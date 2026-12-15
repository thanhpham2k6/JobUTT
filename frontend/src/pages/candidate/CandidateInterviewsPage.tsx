import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, ExternalLink, MapPin, Video } from 'lucide-react';
import { listInterviewsApi } from '../../api/services';
import { PaginationBar } from '../../components/PaginationBar';
import { useToast } from '../../context/ToastContext';
import {
  InterviewItem,
  InterviewStatus,
  PaginationMeta,
  PopulatedCandidate,
  PopulatedJobSummary,
} from '../../types/api';
import { formatDateVi, INTERVIEW_STATUS_BADGE } from '../../utils/format';

export const CandidateInterviewsPage: React.FC = () => {
  const { showError } = useToast();
  const [items, setItems] = useState<InterviewItem[]>([]);
  const [status, setStatus] = useState<InterviewStatus | ''>('');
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
        status: status || undefined,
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
  }, [status, page, showError]);

  useEffect(() => {
    void loadInterviews();
  }, [loadInterviews]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy-900">
            <CalendarClock className="h-6 w-6 text-tealbrand-600" />
            Lịch phỏng vấn của tôi
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Bảo vệ bởi Partial Unique Index <code className="font-mono">puq_interviews_candidate_slot</code>{' '}
            (ứng viên không bao giờ bị xếp 2 lịch <code className="font-mono">SCHEDULED</code> cùng ca).
          </p>
        </div>

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as InterviewStatus | '');
            setPage(1);
          }}
          className="input-base !w-52"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="SCHEDULED">Đã đặt lịch (SCHEDULED)</option>
          <option value="COMPLETED">Hoàn thành (COMPLETED)</option>
          <option value="CANCELLED">Đã hủy (CANCELLED)</option>
        </select>
      </div>

      {loading ? (
        <div className="card p-8 text-center text-sm text-slate-500">Đang tải lịch phỏng vấn...</div>
      ) : items.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-600">
          Hiện chưa có lịch phỏng vấn nào.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((iv) => {
            const job =
              typeof iv.job_id === 'object' ? (iv.job_id as PopulatedJobSummary) : null;
            const hr =
              typeof iv.interviewer_id === 'object'
                ? (iv.interviewer_id as PopulatedCandidate)
                : null;
            const badge = INTERVIEW_STATUS_BADGE[iv.status];

            return (
              <div key={iv._id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-navy-900">
                        {job ? job.title : 'Phỏng vấn tuyển dụng'}
                      </h3>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
                        Kết quả: {iv.result}
                      </span>
                    </div>
                    {job && (
                      <p className="mt-1 text-xs font-medium text-slate-600">
                        {job.company_snapshot.name}
                      </p>
                    )}
                  </div>
                  <div className="rounded-lg bg-navy-50 px-3 py-1.5 text-right">
                    <div className="font-mono text-xs font-bold text-navy-900">
                      {formatDateVi(iv.interview_date)}
                    </div>
                    <div className="font-mono text-xs font-semibold text-tealbrand-700">
                      {iv.time_slot}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1 font-medium">
                    {iv.mode === 'ONLINE' ? (
                      <Video className="h-3.5 w-3.5 text-tealbrand-600" />
                    ) : (
                      <MapPin className="h-3.5 w-3.5 text-navy-700" />
                    )}
                    {iv.mode}
                  </span>
                  {iv.location_or_link && (
                    <span className="inline-flex items-center gap-1 text-tealbrand-700">
                      {iv.location_or_link.startsWith('http') ? (
                        <a
                          href={iv.location_or_link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 underline"
                        >
                          {iv.location_or_link}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        iv.location_or_link
                      )}
                    </span>
                  )}
                  {hr && <span>Người phỏng vấn: {hr.full_name}</span>}
                </div>
                {iv.notes && (
                  <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                    Ghi chú: {iv.notes}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <PaginationBar pagination={pagination} onPageChange={(p) => setPage(p)} />
    </div>
  );
};
