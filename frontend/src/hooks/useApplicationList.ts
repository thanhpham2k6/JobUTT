import { useEffect, useState } from 'react';
import { listApplicationsApi } from '../api/services';
import { useToast } from '../context/ToastContext';
import type { ApplicationItem, ApplicationStatus, PaginationMeta } from '../types/api';

export function useApplicationList(enabled = true) {
  const { showError } = useToast();
  const [items, setItems] = useState<ApplicationItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | ''>('');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1, limit: 10, total: 0, total_pages: 1,
  });
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled) {
      setItems([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    listApplicationsApi({ status: statusFilter || undefined, page, limit: 10 }, signal)
      .then((res) => {
        if (signal.aborted) return;
        if (page > 1 && !res.items.length) {
          setPage(Math.max(1, res.pagination.total_pages));
          return;
        }
        setItems(res.items);
        setPagination(res.pagination);
      })
      .catch((err) => {
        if (signal.aborted) return;
        setItems([]);
        showError(err, 'Không tải được danh sách đơn');
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [enabled, statusFilter, page, revision, showError]);

  return {
    items, statusFilter, setStatusFilter, setPage, pagination, loading,
    reload: () => setRevision((previous) => previous + 1),
  };
}
