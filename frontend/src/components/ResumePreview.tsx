import React, { useEffect, useState } from 'react';
import { getApplicationApi } from '../api/services';
import { extractErrorInfo } from '../api/axiosClient';
import { ApplicationItem, PopulatedResumeSummary } from '../types/api';
import { formatDateVi, formatSalaryRange, WORK_MODE_LABELS } from '../utils/format';

type ResumeContent = Omit<PopulatedResumeSummary, '_id'>;

export const ResumePreview: React.FC<{ resume: ResumeContent }> = ({ resume }) => (
  <div className="space-y-2 break-words text-sm text-slate-700">
    <h3 className="font-bold text-navy-900">{resume.title}</h3>
    {resume.summary && <p className="whitespace-pre-wrap">{resume.summary}</p>}
    {resume.skills.length > 0 && (
      <p><strong>Kỹ năng</strong> · {resume.skills.join(', ')}</p>
    )}
    {!!resume.experiences?.length && (
      <div>
        <h4 className="font-semibold text-navy-900">Kinh nghiệm làm việc</h4>
        {resume.experiences.map((item, index) => (
          <div key={index} className="mt-1 border-l-2 border-utt-200 pl-3">
            <p>{item.position} · {item.company}</p>
            <p className="text-xs text-slate-500">
              {formatDateVi(item.from)} – {item.to ? formatDateVi(item.to) : 'Hiện tại'}
            </p>
            {item.description && <p className="whitespace-pre-wrap">{item.description}</p>}
          </div>
        ))}
      </div>
    )}
    {!!resume.educations?.length && (
      <div>
        <h4 className="font-semibold text-navy-900">Học vấn</h4>
        {resume.educations.map((item, index) => (
          <div key={index} className="mt-1 border-l-2 border-utt-200 pl-3">
            <p>{item.major} · {item.school}{item.gpa != null && ` · GPA ${item.gpa}/4`}</p>
            <p className="text-xs text-slate-500">
              {formatDateVi(item.from)} – {item.to ? formatDateVi(item.to) : 'Hiện tại'}
            </p>
          </div>
        ))}
      </div>
    )}
  </div>
);

// Chỉ tải dữ liệu chi tiết khi người xem mở hồ sơ. Đơn cũ có thể chưa lưu bản sao CV.
export const SubmittedResume: React.FC<{ applicationId: string }> = ({ applicationId }) => {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<ApplicationItem | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setError('');
    getApplicationApi(applicationId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setDetail(data);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(extractErrorInfo(err).message);
      });
    return () => controller.abort();
  }, [applicationId, open]);

  const resume = detail?.resume_snapshot ??
    (typeof detail?.resume_id === 'object' ? detail.resume_id : null);
  const job = detail?.job_snapshot;
  return (
    <div className="mt-3">
      <button
        type="button"
        aria-expanded={open}
        className="text-sm font-semibold text-utt-700 hover:underline"
        onClick={() => setOpen(!open)}
      >
        {open ? 'Thu gọn hồ sơ' : 'Xem CV và thư giới thiệu'}
      </button>
      {open && (
        <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
          {error ? <p role="alert" className="text-sm text-rose-700">{error}</p> : !detail ? (
            <p role="status" className="text-sm text-slate-500">Đang tải hồ sơ...</p>
          ) : (
            <>
              {resume ? (
                <>
                  <p className="mb-2 text-xs font-semibold text-utt-700">
                    {detail.resume_snapshot_source === 'BEFORE_EDIT'
                      ? 'Bản CV của đơn cũ được lưu trước khi chỉnh sửa hoặc ẩn'
                      : detail.resume_snapshot
                        ? 'Bản CV tại thời điểm nộp'
                        : 'Bản CV hiện có của đơn cũ'}
                  </p>
                  <ResumePreview resume={resume} />
                </>
              ) : <p className="text-sm text-slate-500">Không còn dữ liệu CV của đơn này.</p>}
              <h4 className="mt-3 border-t border-slate-200 pt-3 text-sm font-semibold text-navy-900">
                Thư giới thiệu
              </h4>
              <p className="whitespace-pre-wrap break-words text-sm text-slate-700">
                {detail.cover_letter || 'Không có thư giới thiệu.'}
              </p>
              {job && (
                <details className="mt-3 space-y-1 break-words border-t border-slate-200 pt-3 text-sm text-slate-700">
                  <summary className="cursor-pointer font-semibold text-utt-700">
                    Tin tuyển dụng tại thời điểm nộp
                  </summary>
                  <p className="font-semibold text-navy-900">{job.title} · {job.company_snapshot.name}</p>
                  <p>
                    {WORK_MODE_LABELS[job.work_mode]} · {job.location.city}
                    {job.location.address && ` · ${job.location.address}`}
                  </p>
                  <p>
                    {formatSalaryRange(job.salary_range.min, job.salary_range.max, job.salary_range.currency)}
                    {' '}· Hạn nộp {formatDateVi(job.deadline)}
                  </p>
                  {job.skills.length > 0 && <p>Kỹ năng · {job.skills.join(', ')}</p>}
                  {job.description && <p className="whitespace-pre-wrap">{job.description}</p>}
                </details>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
