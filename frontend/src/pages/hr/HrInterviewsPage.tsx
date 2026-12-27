import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, ExternalLink, XCircle } from 'lucide-react';
import { listInterviewsApi, updateInterviewStatusApi } from '../../api/services';
import { HrCompanyRequiredNotice } from '../../components/HrCompanyRequiredNotice';
import { PaginationBar } from '../../components/PaginationBar';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  InterviewItem,
  InterviewResult,
  InterviewStatus,
  PaginationMeta,
  PopulatedCandidate,
  PopulatedJobSummary,
} from '../../types/api';
import {
  formatDateVi,
  INTERVIEW_MODE_LABELS,
  INTERVIEW_RESULT_LABELS,
  INTERVIEW_STATUS_BADGE,
} from '../../utils/format';

export const HrInterviewsPage: React.FC = () => {
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();
  const needsCompany = user?.role === 'HR' && !user.company_id;

  const [items, setItems] = useState<InterviewItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<InterviewStatus | ''>('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    total_pages: 1,
  });
  const [loading, setLoading] = useState(!needsCompany);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});

  const loadInterviews = useCallback(async () => {
    if (needsCompany) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await listInterviewsApi({
        status: statusFilter || undefined,
        page,
        limit: 10,
      });
      if (page > 1 && res.items.length === 0) {
        setPage(Math.max(1, res.pagination.total_pages));
        return;
      }
      setItems(res.items);
      setPagination(res.pagination);
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  }, [needsCompany, statusFilter, page, showError]);

  useEffect(() => {
    void loadInterviews();
  }, [loadInterviews]);

  const handleComplete = async (iv: InterviewItem, result: Extract<InterviewResult, 'PASS' | 'FAIL'>) => {
    if (busyIds[iv._id]) return;
    if (result === 'FAIL' && !window.confirm('Xác nhận chưa đạt và từ chối đơn ứng tuyển này?')) return;
    setBusyIds((prev) => ({ ...prev, [iv._id]: true }));
    try {
      await updateInterviewStatusApi(iv._id, {
        status: 'COMPLETED',
        result,
      });
      showSuccess(
        `Đã cập nhật kết quả phỏng vấn: ${INTERVIEW_RESULT_LABELS[result]}`
      );
      await loadInterviews();
    } catch (err) {
      showError(err);
    } finally {
      setBusyIds((prev) => ({ ...prev, [iv._id]: false }));
    }
  };

  const handleCancel = async (iv: InterviewItem) => {
    if (busyIds[iv._id]) return;
    if (!window.confirm('Bạn có chắc muốn hủy lịch phỏng vấn này không?')) {
      return;
    }
    setBusyIds((prev) => ({ ...prev, [iv._id]: true }));
    try {
      await updateInterviewStatusApi(iv._id, {
        status: 'CANCELLED',
      });
      showSuccess('Đã hủy lịch phỏng vấn thành công');
      await loadInterviews();
    } catch (err) {
      showError(err);
    } finally {
      setBusyIds((prev) => ({ ...prev, [iv._id]: false }));
    }
  };

  if (needsCompany) {
    return <HrCompanyRequiredNotice />;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy-900">
            <CalendarClock className="h-6 w-6 text-utt-600" />
            Quản lý Lịch phỏng vấn
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Theo dõi lịch phỏng vấn với ứng viên, cập nhật kết quả hoặc hủy lịch khi cần thay đổi.
          </p>
        </div>

        <select
          aria-label="Lọc trạng thái lịch phỏng vấn"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as InterviewStatus | '');
            setPage(1);
          }}
          className="input-base !w-52"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="SCHEDULED">Đã đặt lịch</option>
          <option value="COMPLETED">Hoàn thành</option>
          <option value="CANCELLED">Đã hủy</option>
        </select>
      </div>

      {loading ? (
        <div className="card p-8 text-center text-sm text-slate-500">Đang tải lịch phỏng vấn...</div>
      ) : items.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-600">
          Không có lịch phỏng vấn nào khớp bộ lọc.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((iv) => {
            const job =
              typeof iv.job_id === 'object' ? (iv.job_id as PopulatedJobSummary) : null;
            const cand =
              typeof iv.candidate_id === 'object'
                ? (iv.candidate_id as PopulatedCandidate)
                : null;
            const interviewer =
              typeof iv.interviewer_id === 'object' && iv.interviewer_id !== null
                ? (iv.interviewer_id as PopulatedCandidate)
                : null;
            const badge = INTERVIEW_STATUS_BADGE[iv.status];
            const isBusy = Boolean(busyIds[iv._id]);
            const isHttpLink = /^https?:\/\//i.test(iv.location_or_link || '');

            return (
              <div key={iv._id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-navy-900">
                        {cand ? cand.full_name : 'Ứng viên'}
                      </span>
                      {cand && <span className="text-xs text-slate-500">({cand.email})</span>}
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {INTERVIEW_RESULT_LABELS[iv.result] ?? iv.result}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-semibold text-utt-700">
                      {job ? job.title : 'Tin tuyển dụng'}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-slate-600">
                      <span className="font-mono font-bold text-navy-900">
                        {formatDateVi(iv.interview_date)} · {iv.time_slot}
                      </span>
                      <span>Hình thức: {INTERVIEW_MODE_LABELS[iv.mode] ?? iv.mode}</span>
                      {interviewer && <span>Người phỏng vấn: {interviewer.full_name}</span>}
                      {iv.location_or_link && (
                        <span>
                          Địa điểm/Link:{' '}
                          {isHttpLink ? (
                            <a
                              href={iv.location_or_link}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-utt-700 hover:underline"
                            >
                              {iv.location_or_link}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            iv.location_or_link
                          )}
                        </span>
                      )}
                    </div>
                    {iv.notes && (
                      <p className="mt-1.5 text-xs text-slate-500">Ghi chú: {iv.notes}</p>
                    )}
                  </div>

                  {iv.status === 'SCHEDULED' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleComplete(iv, 'PASS')}
                        className="btn-utt !px-3 !py-1.5 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Đạt
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleComplete(iv, 'FAIL')}
                        className="btn-secondary !px-3 !py-1.5 text-xs"
                      >
                        Chưa đạt
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleCancel(iv)}
                        className="btn-danger !px-3 !py-1.5 text-xs"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Hủy lịch
                      </button>
                    </div>
                  )}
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
