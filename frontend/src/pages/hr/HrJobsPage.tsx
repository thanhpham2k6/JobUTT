import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Edit3, Plus, Trash2 } from 'lucide-react';
import {
  createJobApi,
  deleteJobApi,
  listJobsApi,
  updateJobApi,
} from '../../api/services';
import { PaginationBar } from '../../components/PaginationBar';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Job, JobStatus, JobWorkMode, PaginationMeta } from '../../types/api';
import {
  endOfVietnamDay,
  formatDateVi,
  formatSalaryRange,
  JOB_STATUS_BADGE,
  vietnamDateInput,
  WORK_MODE_LABELS,
} from '../../utils/format';

interface JobFormState {
  title: string;
  description: string;
  skillsText: string;
  salaryMin: string;
  salaryMax: string;
  city: string;
  address: string;
  work_mode: JobWorkMode;
  hiring_quota: string;
  max_applications: string;
  deadline: string;
  status: JobStatus;
}

const EMPTY_JOB_FORM: JobFormState = {
  title: '',
  description: '',
  skillsText: 'Node.js, TypeScript, MongoDB',
  salaryMin: '15000000',
  salaryMax: '28000000',
  city: 'Hà Nội',
  address: '54 Triều Khúc, Thanh Xuân, Hà Nội',
  work_mode: 'HYBRID',
  hiring_quota: '2',
  max_applications: '30',
  deadline: '',
  status: 'OPEN',
};

export const HrJobsPage: React.FC = () => {
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [statusFilter, setStatusFilter] = useState<JobStatus | ''>('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    total_pages: 1,
  });
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const editingId = editingJob?._id;
  const [form, setForm] = useState<JobFormState>(EMPTY_JOB_FORM);
  const [saving, setSaving] = useState(false);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const reopening = editingJob?.status !== 'OPEN' && form.status === 'OPEN';
  const minimumQuota = Math.max(1, (editingJob?.hired_count ?? 0) + Number(form.status === 'OPEN'));
  const minimumApplications = Math.max(
    1, Number(form.hiring_quota), (editingJob?.applied_count ?? 0) + Number(reopening)
  );

  const loadJobs = useCallback(async () => {
    if (!user?.company_id) {
      setJobs([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await listJobsApi({
        company_id: user.company_id,
        status: statusFilter || undefined,
        page,
        limit: 10,
      });
      if (page > 1 && res.items.length === 0) {
        setPage(Math.max(1, res.pagination.total_pages));
        return;
      }
      setJobs(res.items);
      setPagination(res.pagination);
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  }, [user?.company_id, statusFilter, page, showError]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const openCreate = () => {
    setEditingJob(null);
    setForm({ ...EMPTY_JOB_FORM, deadline: vietnamDateInput(Date.now() + 30 * 86_400_000) });
    setShowForm(true);
  };

  const openEdit = (job: Job) => {
    setEditingJob(job);
    setForm({
      title: job.title,
      description: job.description,
      skillsText: job.skills.join(', '),
      salaryMin: String(job.salary_range.min),
      salaryMax: String(job.salary_range.max),
      city: job.location.city,
      address: job.location.address,
      work_mode: job.work_mode,
      hiring_quota: String(job.hiring_quota),
      max_applications: String(job.max_applications),
      deadline: vietnamDateInput(job.deadline),
      status: job.status,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const skills = form.skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        skills,
        salary_range: {
          min: Number(form.salaryMin),
          max: Number(form.salaryMax),
          currency: 'VND',
        },
        location: {
          city: form.city.trim(),
          address: form.address.trim(),
        },
        work_mode: form.work_mode,
        hiring_quota: Number(form.hiring_quota),
        max_applications: Number(form.max_applications),
        deadline: endOfVietnamDay(form.deadline),
        status: form.status,
      };

      if (editingId) {
        await updateJobApi(editingId, payload);
        showSuccess('Đã cập nhật tin tuyển dụng thành công');
      } else {
        await createJobApi(payload);
        showSuccess('Đăng tin tuyển dụng mới thành công');
      }
      setShowForm(false);
      await loadJobs();
    } catch (err) {
      showError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (busyIds[id]) return;
    if (!window.confirm('Ẩn tin tuyển dụng này? Các đơn đã nhận vẫn được lưu.')) return;
    setBusyIds((prev) => ({ ...prev, [id]: true }));
    try {
      await deleteJobApi(id);
      showSuccess('Đã ẩn tin tuyển dụng');
      if (editingId === id) setShowForm(false);
      await loadJobs();
    } catch (err) {
      showError(err);
    } finally {
      setBusyIds((prev) => ({ ...prev, [id]: false }));
    }
  };

  if (!user?.company_id) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <div className="card p-8">
          <p className="text-base font-bold text-navy-900">
            Tài khoản HR chưa gắn với doanh nghiệp nào
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Hãy đăng ký hồ sơ doanh nghiệp và chờ quản trị viên phê duyệt trước khi đăng tin tuyển dụng.
          </p>
          <Link to="/hr/company" className="btn-utt mt-4">
            Đăng ký Hồ sơ Doanh nghiệp
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy-900">
            <Briefcase className="h-6 w-6 text-utt-600" />
            Quản lý Tin tuyển dụng
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Đăng tin, chỉnh sửa và theo dõi tiến độ tuyển dụng của doanh nghiệp.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Lọc trạng thái tin tuyển dụng"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as JobStatus | '');
              setPage(1);
            }}
            className="input-base !w-44"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="OPEN">Đang tuyển</option>
            <option value="DRAFT">Bản nháp</option>
            <option value="CLOSED">Đã đóng</option>
            <option value="EXPIRED">Hết hạn</option>
          </select>
          <button type="button" onClick={openCreate} className="btn-utt">
            <Plus className="h-4 w-4" />
            Đăng tin mới
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="card mb-6 border-utt-300 p-6">
          <h2 className="text-base font-bold text-navy-900">
            {editingId ? 'Chỉnh sửa tin tuyển dụng' : 'Đăng tin tuyển dụng mới'}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="job-title"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Tiêu đề tin tuyển dụng *
              </label>
              <input
                id="job-title"
                type="text"
                required
                minLength={3}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Kỹ sư Backend Node.js & MongoDB"
                className="input-base"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="job-description"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Mô tả công việc
              </label>
              <textarea
                id="job-description"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="input-base"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="job-skills"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Kỹ năng yêu cầu (cách nhau bởi dấu phẩy)
              </label>
              <input
                id="job-skills"
                type="text"
                value={form.skillsText}
                onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
                className="input-base"
              />
            </div>

            <div>
              <label
                htmlFor="job-work-mode"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Hình thức làm việc
              </label>
              <select
                id="job-work-mode"
                value={form.work_mode}
                onChange={(e) => setForm({ ...form, work_mode: e.target.value as JobWorkMode })}
                className="input-base"
              >
                <option value="ONSITE">Tại văn phòng</option>
                <option value="HYBRID">Linh hoạt</option>
                <option value="REMOTE">Làm việc từ xa</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="job-salary-min"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Lương tối thiểu (VND)
              </label>
              <input
                id="job-salary-min"
                type="number"
                required
                min={0}
                value={form.salaryMin}
                onChange={(e) => setForm({ ...form, salaryMin: e.target.value })}
                className="input-base"
              />
            </div>

            <div>
              <label
                htmlFor="job-salary-max"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Lương tối đa (VND)
              </label>
              <input
                id="job-salary-max"
                type="number"
                required
                min={Number(form.salaryMin)}
                value={form.salaryMax}
                onChange={(e) => setForm({ ...form, salaryMax: e.target.value })}
                className="input-base"
              />
            </div>

            <div>
              <label
                htmlFor="job-city"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Thành phố *
              </label>
              <input
                id="job-city"
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="input-base"
              />
            </div>

            <div>
              <label
                htmlFor="job-address"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Địa chỉ làm việc
              </label>
              <input
                id="job-address"
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="input-base"
              />
            </div>

            <div>
              <label
                htmlFor="job-hiring-quota"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Chỉ tiêu cần tuyển *
              </label>
              <input
                id="job-hiring-quota"
                type="number"
                required
                min={minimumQuota}
                value={form.hiring_quota}
                onChange={(e) => setForm({ ...form, hiring_quota: e.target.value })}
                className="input-base"
              />
              {Number(form.hiring_quota) < minimumQuota && (
                <p className="mt-1 text-xs text-rose-700">Chỉ tiêu tối thiểu là {minimumQuota} người.</p>
              )}
            </div>

            <div>
              <label
                htmlFor="job-max-applications"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Số hồ sơ tiếp nhận tối đa *
              </label>
              <input
                id="job-max-applications"
                type="number"
                required
                min={minimumApplications}
                value={form.max_applications}
                onChange={(e) => setForm({ ...form, max_applications: e.target.value })}
                className="input-base"
              />
              {Number(form.max_applications) < minimumApplications && (
                <p className="mt-1 text-xs text-rose-700">
                  Cần tiếp nhận ít nhất {minimumApplications} hồ sơ để đáp ứng chỉ tiêu và số đơn hiện có.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="job-deadline"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Hạn nộp hồ sơ (hết ngày theo giờ Việt Nam) *
              </label>
              <input
                id="job-deadline"
                type="date"
                min={form.status === 'OPEN' ? vietnamDateInput() : undefined}
                required
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="input-base"
              />
            </div>

            <div>
              <label
                htmlFor="job-status"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Trạng thái
              </label>
              <select
                id="job-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as JobStatus })}
                className="input-base"
              >
                <option value="OPEN">Đang tuyển</option>
                <option value="DRAFT">Bản nháp</option>
                <option value="CLOSED">Đã đóng</option>
                <option value="EXPIRED">Hết hạn</option>
              </select>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2">
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Đang lưu...' : editingId ? 'Lưu cập nhật' : 'Đăng tin tuyển dụng'}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">
              Hủy
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="card p-8 text-center text-sm text-slate-500">Đang tải danh sách tin...</div>
      ) : jobs.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-600">
          Doanh nghiệp chưa có tin tuyển dụng nào phù hợp bộ lọc.
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-navy-800 text-xs uppercase text-white">
              <tr>
                <th className="px-4 py-3">Tin tuyển dụng</th>
                <th className="px-4 py-3">Lương / Địa điểm</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Hồ sơ / Chỉ tiêu</th>
                <th className="px-4 py-3">Hạn nộp</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.map((job) => {
                const badge = JOB_STATUS_BADGE[job.status];
                return (
                  <tr key={job._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link
                        to={`/jobs/${job._id}`}
                        className="font-semibold text-navy-900 hover:text-utt-700"
                      >
                        {job.title}
                      </Link>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {job.company_snapshot.name} · {WORK_MODE_LABELS[job.work_mode] ?? job.work_mode}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-semibold text-utt-700">
                        {formatSalaryRange(job.salary_range.min, job.salary_range.max)}
                      </div>
                      <div className="text-slate-500">{job.location.city}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <div>
                        Nộp: <strong>{job.applied_count}</strong>/{job.max_applications}
                      </div>
                      <div className="text-emerald-700">
                        Tuyển: <strong>{job.hired_count}</strong>/{job.hiring_quota}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDateVi(job.deadline)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(job)}
                          className="btn-secondary !px-2.5 !py-1 text-xs"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Sửa
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busyIds[job._id])}
                          title={`Ẩn tin: ${job.title}`}
                          aria-label={`Ẩn tin tuyển dụng ${job.title}`}
                          onClick={() => handleDelete(job._id)}
                          className="btn-secondary !border-rose-200 !px-2.5 !py-1 text-xs !text-rose-600 hover:!bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <PaginationBar pagination={pagination} onPageChange={(p) => setPage(p)} />
    </div>
  );
};
