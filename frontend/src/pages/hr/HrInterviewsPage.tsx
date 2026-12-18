import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, XCircle } from 'lucide-react';
import { listInterviewsApi, updateInterviewStatusApi } from '../../api/services';
import { PaginationBar } from '../../components/PaginationBar';
import { useToast } from '../../context/ToastContext';
import {
  InterviewItem,
  InterviewResult,
  InterviewStatus,
  PaginationMeta,
  PopulatedCandidate,
  PopulatedJobSummary,
} from '../../types/api';
import { formatDateVi, INTERVIEW_STATUS_BADGE } from '../../utils/format';

export const HrInterviewsPage: React.FC = () => {
  const { showSuccess, showError } = useToast();
  const [items, setItems] = useState<InterviewItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<InterviewStatus | ''>('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    total_pages: 1,
  });
  const [loading, setLoading] = useState(true);

  const loadInterviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listInterviewsApi({
        status: statusFilter || undefined,
        page,
        limit: 10,
      });
      setItems(res.items);
      setPagination(res.pagination);
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page, showError]);

  useEffect(() => {
    void loadInterviews();
  }, [loadInterviews]);

  const handleComplete = async (iv: InterviewItem, result: Extract<InterviewResult, 'PASS' | 'FAIL'>) => {
    try {
      await updateInterviewStatusApi(iv._id, {
        status: 'COMPLETED',
        result,
        notes: `Đánh giá phỏng vấn: ${result}`,
      });
      showSuccess(
        `Đã chuyển lịch phỏng vấn sang COMPLETED (kết quả: ${result})`,
        '200 OK'
      );
      await loadInterviews();
    } catch (err) {
      showError(err);
    }
  };

  const handleCancel = async (iv: InterviewItem) => {
    if (
      !window.confirm(
        'Hủy lịch sang CANCELLED sẽ giải phóng khung giờ trên Partial Unique Index để có thể đặt lại. Tiếp tục?'
      )
    ) {
      return;
    }
    try {
      await updateInterviewStatusApi(iv._id, {
        status: 'CANCELLED',
        notes: 'Hủy lịch — giải phóng khung giờ SCHEDULED',
      });
      showSuccess(
        'Đã chuyển sang CANCELLED — khung giờ đã được giải phóng khỏi Partial Unique Index!',
        '200 OK · Slot Released'
      );
      await loadInterviews();
    } catch (err) {
      showError(err);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy-900">
            <CalendarClock className="h-6 w-6 text-tealbrand-600" />
            Quản lý Lịch phỏng vấn (Partial Unique Index)
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Hai chỉ mục <code className="font-mono">puq_interviews_interviewer_slot</code> &amp;{' '}
            <code className="font-mono">puq_interviews_candidate_slot</code> chỉ khóa các bản ghi{' '}
            <code className="font-mono">status: &quot;SCHEDULED&quot;</code> — chuyển sang{' '}
            <code className="font-mono">CANCELLED</code> tự động nhả khung giờ.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as InterviewStatus | '');
            setPage(1);
          }}
          className="input-base !w-52"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="SCHEDULED">SCHEDULED (Đang chiếm ca)</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="CANCELLED">CANCELLED (Đã nhả ca)</option>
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
            const badge = INTERVIEW_STATUS_BADGE[iv.status];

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
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                        {iv.result}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-semibold text-tealbrand-700">
                      {job ? job.title : 'Tin tuyển dụng'}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-slate-600">
                      <span className="font-mono font-bold text-navy-900">
                        {formatDateVi(iv.interview_date)} · {iv.time_slot}
                      </span>
                      <span>Hình thức: {iv.mode}</span>
                      {iv.location_or_link && <span>Địa điểm/Link: {iv.location_or_link}</span>}
                    </div>
                  </div>

                  {iv.status === 'SCHEDULED' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleComplete(iv, 'PASS')}
                        className="btn-teal !px-3 !py-1.5 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Đạt (PASS)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleComplete(iv, 'FAIL')}
                        className="btn-secondary !px-3 !py-1.5 text-xs"
                      >
                        Không đạt (FAIL)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancel(iv)}
                        className="btn-danger !px-3 !py-1.5 text-xs"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Hủy lịch (CANCELLED)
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
