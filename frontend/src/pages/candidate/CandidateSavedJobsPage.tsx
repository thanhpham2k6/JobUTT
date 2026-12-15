import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Building2, MapPin, Trash2 } from 'lucide-react';
import { listSavedJobsApi, unsaveJobApi } from '../../api/services';
import { PaginationBar } from '../../components/PaginationBar';
import { useToast } from '../../context/ToastContext';
import { Job, PaginationMeta, SavedJobItem } from '../../types/api';
import { formatDateVi, formatSalaryRange } from '../../utils/format';

export const CandidateSavedJobsPage: React.FC = () => {
  const { showSuccess, showError } = useToast();
  const [items, setItems] = useState<SavedJobItem[]>([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 12,
    total: 0,
    total_pages: 1,
  });
  const [loading, setLoading] = useState(true);

  const loadSaved = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listSavedJobsApi({ page, limit: 12 });
      setItems(res.items);
      setPagination(res.pagination);
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  }, [page, showError]);

  useEffect(() => {
    void loadSaved();
  }, [loadSaved]);

  const handleUnsave = async (jobId: string) => {
    try {
      await unsaveJobApi(jobId);
      showSuccess('Đã bỏ lưu tin tuyển dụng', '200 OK');
      await loadSaved();
    } catch (err) {
      showError(err);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-5">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy-900">
          <Bookmark className="h-6 w-6 text-tealbrand-600" />
          Tin tuyển dụng đã lưu
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Collection <code className="font-mono">saved_jobs</code> gắn Compound Unique Index{' '}
          <code className="font-mono">(candidate_id, job_id)</code> chống lưu trùng.
        </p>
      </div>

      {loading ? (
        <div className="card p-8 text-center text-sm text-slate-500">Đang tải...</div>
      ) : items.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-sm font-semibold text-slate-700">Bạn chưa lưu tin tuyển dụng nào.</p>
          <Link to="/" className="btn-primary mt-3">
            Khám phá việc làm
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const job = typeof item.job_id === 'object' ? (item.job_id as Job) : null;
            if (!job) return null;
            return (
              <div
                key={item._id}
                className="card flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/jobs/${job._id}`}
                    className="text-base font-bold text-navy-900 hover:text-tealbrand-700"
                  >
                    {job.title}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="h-3.5 w-3.5 text-tealbrand-600" />
                      {job.company_snapshot.name}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {job.location.city}
                    </span>
                    <span className="font-semibold text-tealbrand-700">
                      {formatSalaryRange(
                        job.salary_range.min,
                        job.salary_range.max,
                        job.salary_range.currency
                      )}
                    </span>
                    <span className="text-slate-400">Lưu ngày: {formatDateVi(item.created_at)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link to={`/jobs/${job._id}`} className="btn-teal !px-3 !py-1.5 text-xs">
                    Xem &amp; Nộp CV
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleUnsave(job._id)}
                    className="btn-secondary !border-rose-200 !px-3 !py-1.5 text-xs !text-rose-600 hover:!bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Bỏ lưu
                  </button>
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
