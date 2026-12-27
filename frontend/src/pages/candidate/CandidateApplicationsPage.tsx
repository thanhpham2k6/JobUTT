import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, FileText, Send } from 'lucide-react';
import { updateApplicationStatusApi } from '../../api/services';
import { SubmittedResume } from '../../components/ResumePreview';
import { useApplicationList } from '../../hooks/useApplicationList';
import { isActiveApplication } from '../../utils/application';
import { PaginationBar } from '../../components/PaginationBar';
import { useToast } from '../../context/ToastContext';
import {
  ApplicationStatus,
  PopulatedJobSummary,
  PopulatedResumeSummary,
} from '../../types/api';
import { APP_STATUS_BADGE, formatDateTimeVi } from '../../utils/format';

const STATUS_OPTIONS: Array<ApplicationStatus | ''> = [
  '',
  'APPLIED',
  'SCREENING',
  'INTERVIEW',
  'OFFER',
  'HIRED',
  'REJECTED',
  'WITHDRAWN',
];

export const CandidateApplicationsPage: React.FC = () => {
  const { showError, showSuccess } = useToast();
  const { items, statusFilter, setStatusFilter, setPage, pagination, loading, reload } =
    useApplicationList();
  const [withdrawing, setWithdrawing] = useState(false);

  const handleWithdraw = async (applicationId: string) => {
    if (!window.confirm(
      'Rút đơn này và hủy lịch phỏng vấn đang chờ? Bạn sẽ không thể nộp lại vào tin này.'
    )) return;
    setWithdrawing(true);
    try {
      await updateApplicationStatusApi(applicationId, 'WITHDRAWN');
      showSuccess('Đã rút đơn ứng tuyển.');
      reload();
    } catch (err) {
      showError(err, 'Không thể rút đơn');
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy-900">
            <Send className="h-6 w-6 text-utt-600" />
            Đơn ứng tuyển &amp; Lịch sử trạng thái
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Theo dõi tiến độ xử lý hồ sơ của bạn qua từng vòng tuyển dụng.
          </p>
        </div>

        <select
          aria-label="Lọc trạng thái đơn ứng tuyển"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as ApplicationStatus | '');
            setPage(1);
          }}
          className="input-base !w-52"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt || 'ALL'} value={opt}>
              {opt ? APP_STATUS_BADGE[opt].label : 'Tất cả trạng thái'}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="card p-8 text-center text-sm text-slate-500">Đang tải đơn ứng tuyển...</div>
      ) : items.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-sm font-semibold text-slate-700">Chưa có đơn ứng tuyển nào.</p>
          <Link to="/" className="btn-primary mt-3">
            Tìm việc làm ngay
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((app) => {
            const job =
              typeof app.job_id === 'object' ? (app.job_id as PopulatedJobSummary) : null;
            const resume =
              typeof app.resume_id === 'object' ? (app.resume_id as PopulatedResumeSummary) : null;
            const badge = APP_STATUS_BADGE[app.status];

            return (
              <div key={app._id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {job ? (
                        job.archived_at ? (
                          <>
                            <span className="text-base font-bold text-slate-500">{job.title}</span>
                            <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                              Tin đã ẩn
                            </span>
                          </>
                        ) : (
                          <Link
                            to={`/jobs/${job._id}`}
                            className="text-base font-bold text-navy-900 hover:text-utt-700"
                          >
                            {job.title}
                          </Link>
                        )
                      ) : (
                        <span className="font-bold text-navy-900">Tin tuyển dụng đã bị xóa</span>
                      )}
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      {job && <span>{job.company_snapshot.name}</span>}
                      {resume && (
                        <span className="inline-flex items-center gap-1 text-utt-700">
                          <FileText className="h-3.5 w-3.5" />
                          CV: {resume.title}
                        </span>
                      )}
                      <span className="text-slate-400">
                        Nộp lúc: {formatDateTimeVi(app.created_at)}
                      </span>
                    </div>
                  </div>
                  {isActiveApplication(app.status) && (
                    <button
                      type="button"
                      disabled={withdrawing}
                      onClick={() => handleWithdraw(app._id)}
                      className="btn-secondary !border-rose-200 !text-rose-600"
                    >
                      Rút đơn
                    </button>
                  )}
                </div>
                <SubmittedResume applicationId={app._id} />

                {/* Status history timeline */}
                <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    <Clock className="h-3.5 w-3.5 text-utt-600" />
                    Lịch sử cập nhật ({app.status_history.length} mốc)
                  </div>
                  <ol className="relative ml-2 space-y-2 border-l-2 border-utt-200 pl-4">
                    {app.status_history.map((h, idx) => (
                      <li key={idx} className="relative text-xs">
                        <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-utt-600 ring-2 ring-white" />
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-navy-900">
                            {APP_STATUS_BADGE[h.status]?.label ?? h.status}
                          </span>
                          <span className="text-slate-400">{formatDateTimeVi(h.changed_at)}</span>
                        </div>
                        {h.note && <p className="mt-0.5 text-slate-600">{h.note}</p>}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PaginationBar pagination={pagination} onPageChange={(p) => setPage(p)} />
    </div>
  );
};
