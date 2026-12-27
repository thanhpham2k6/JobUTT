import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Building2, MapPin, Trash2 } from 'lucide-react';
import { listSavedJobsApi, unsaveJobApi } from '../../api/services';
import { CompanyLogo } from '../../components/CompanyLogo';
import { PaginationBar } from '../../components/PaginationBar';
import { useToast } from '../../context/ToastContext';
import { Job, PaginationMeta, SavedJobItem } from '../../types/api';
import { formatDateVi, formatSalaryRange, JOB_STATUS_BADGE } from '../../utils/format';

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
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});

  const loadSaved = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listSavedJobsApi({ page, limit: 12 });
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
  }, [page, showError]);

  useEffect(() => {
    void loadSaved();
  }, [loadSaved]);

  const handleUnsave = async (jobId: string) => {
    if (busyIds[jobId]) return;
    setBusyIds((prev) => ({ ...prev, [jobId]: true }));
    try {
      await unsaveJobApi(jobId);
      showSuccess('Đã bỏ lưu tin tuyển dụng');
      await loadSaved();
    } catch (err) {
      showError(err);
    } finally {
      setBusyIds((prev) => ({ ...prev, [jobId]: false }));
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-5">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy-900">
          <Bookmark className="h-6 w-6 text-utt-600" />
          Tin tuyển dụng đã lưu
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Danh sách các vị trí bạn đang quan tâm để xem lại và ứng tuyển nhanh.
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
            const job =
              typeof item.job_id === 'object' && item.job_id !== null ? (item.job_id as Job) : null;
            if (!job) {
              return (
                <div
                  key={item._id}
                  className="card flex flex-wrap items-center justify-between gap-4 p-4"
                >
                  <div className="text-sm font-semibold text-slate-600">
                    Tin tuyển dụng không còn tồn tại
                  </div>
                  <span className="text-xs text-slate-400">
                    Lưu ngày: {formatDateVi(item.created_at)}
                  </span>
                </div>
              );
            }
            const isArchived = Boolean(job.archived_at);
            const statusBadge = JOB_STATUS_BADGE[job.status];
            return (
              <div
                key={item._id}
                className="card group flex flex-wrap items-center justify-between gap-4 p-4 transition hover:border-utt-400"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <CompanyLogo
                    companyId={job.company_snapshot.company_id}
                    name={job.company_snapshot.name}
                    logoUrl={job.company_snapshot.logo_url}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {isArchived ? (
                        <span className="text-base font-bold text-slate-500">{job.title}</span>
                      ) : (
                        <Link
                          to={`/jobs/${job._id}`}
                          className="text-base font-bold text-navy-900 hover:text-utt-700"
                        >
                          {job.title}
                        </Link>
                      )}
                      {isArchived ? (
                        <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          Tin đã ẩn
                        </span>
                      ) : (
                        job.status !== 'OPEN' &&
                        statusBadge && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusBadge.cls}`}
                          >
                            {statusBadge.label}
                          </span>
                        )
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5 text-utt-600" />
                        {job.company_snapshot.name}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {job.location.city}
                      </span>
                      <span className="font-semibold text-utt-700">
                        {formatSalaryRange(
                          job.salary_range.min,
                          job.salary_range.max,
                          job.salary_range.currency
                        )}
                      </span>
                      <span className="text-slate-400">
                        Lưu ngày: {formatDateVi(item.created_at)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {!isArchived && (
                    <Link to={`/jobs/${job._id}`} className="btn-utt !px-3 !py-1.5 text-xs">
                      Xem &amp; Nộp CV
                    </Link>
                  )}
                  <button
                    type="button"
                    disabled={Boolean(busyIds[job._id])}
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
