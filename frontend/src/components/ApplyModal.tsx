import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, FileText, Send } from 'lucide-react';
import { applicationsApi, resumesApi } from '../api/endpoints';
import { extractApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { Job, Resume } from '../types/api';
import { formatSalaryVnd } from '../utils/visuals';

interface ApplyModalProps {
  job: Job | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export function ApplyModal({ job, onClose, onSuccess }: ApplyModalProps) {
  const { showToast } = useToast();
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [coverLetter, setCoverLetter] = useState('');

  useEffect(() => {
    if (!job) return;
    setLoading(true);
    resumesApi
      .listMine({ limit: 20 })
      .then((res) => {
        const list = res.data || [];
        setResumes(list);
        const def = list.find((r) => r.is_default) || list[0];
        setSelectedResumeId(def?._id || '');
      })
      .catch((err) => {
        const e = extractApiError(err);
        showToast('Không tải được danh sách CV', e.message, 'error');
      })
      .finally(() => setLoading(false));
  }, [job, showToast]);

  if (!job) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResumeId) {
      showToast('Chưa chọn CV', 'Bạn cần tạo ít nhất 1 CV trước khi ứng tuyển.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await applicationsApi.apply({
        job_id: job._id,
        resume_id: selectedResumeId,
        cover_letter: coverLetter.trim(),
      });
      showToast('Ứng tuyển thành công!', res.message, 'success');
      onSuccess?.();
      onClose();
    } catch (err) {
      const e2 = extractApiError(err);
      showToast(
        e2.status === 409 ? 'Bạn đã ứng tuyển tin này (409)' : 'Không thể nộp đơn',
        e2.message,
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <div className="utt-card rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b utt-divider pb-3">
          <h3 className="font-bold text-base">⚡ Nộp hồ sơ ứng tuyển (ACID Transaction)</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full utt-surface flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 rounded-2xl box-utt-blue text-xs space-y-0.5">
          <div className="font-bold text-sm">{job.title}</div>
          <div className="utt-muted">
            {job.company_snapshot?.name} · {job.location.city} ·{' '}
            <strong style={{ color: 'var(--s-orange-text)' }}>
              {formatSalaryVnd(job.salary_range.min, job.salary_range.max)}
            </strong>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold">Chọn phiên bản CV để nộp *</label>
              <Link
                to="/candidate/resumes"
                onClick={onClose}
                className="font-semibold hover:underline"
                style={{ color: 'var(--s-blue-text)' }}
              >
                + Tạo CV mới
              </Link>
            </div>

            {loading ? (
              <div className="p-4 rounded-xl utt-surface text-center utt-subtle">
                Đang tải danh sách CV của bạn...
              </div>
            ) : resumes.length === 0 ? (
              <div className="p-4 rounded-xl box-utt-orange space-y-2">
                <div className="font-semibold">Bạn chưa có CV nào trong hệ thống.</div>
                <Link
                  to="/candidate/resumes"
                  onClick={onClose}
                  className="inline-block px-4 py-1.5 rounded-full btn-utt-orange font-semibold"
                >
                  Đi tới Kho CV để tạo ngay →
                </Link>
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {resumes.map((r) => (
                  <label
                    key={r._id}
                    className={`flex items-start gap-2.5 p-3 rounded-xl cursor-pointer transition ${
                      selectedResumeId === r._id ? 'box-utt-blue' : 'utt-surface'
                    }`}
                  >
                    <input
                      type="radio"
                      name="resume_id"
                      value={r._id}
                      checked={selectedResumeId === r._id}
                      onChange={() => setSelectedResumeId(r._id)}
                      className="mt-0.5 accent-[#14539A]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{r.title}</span>
                        {r.is_default && (
                          <span className="badge-ok px-2 py-0.2 rounded-full text-[10px]">
                            Mặc định
                          </span>
                        )}
                      </div>
                      {r.skills.length > 0 && (
                        <div className="utt-subtle mt-0.5 truncate">
                          {r.skills.join(' · ')}
                        </div>
                      )}
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold block">
              Thư giới thiệu gửi HR (<code>cover_letter</code>)
            </label>
            <textarea
              rows={3}
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
              placeholder="Giới thiệu ngắn về điểm mạnh, dự án tiêu biểu hoặc khung giờ bạn rảnh phỏng vấn..."
              className="w-full px-3.5 py-2.5 rounded-xl utt-surface focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t utt-divider">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full utt-surface font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting || resumes.length === 0}
              className="px-5 py-2 rounded-full btn-utt-orange font-semibold cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Đang nộp...' : 'Gửi hồ sơ ngay'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
