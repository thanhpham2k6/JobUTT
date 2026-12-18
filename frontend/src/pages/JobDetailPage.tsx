import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  DollarSign,
  FileText,
  MapPin,
  Send,
  Shield,
  Users,
} from 'lucide-react';
import {
  applyJobApi,
  getJobByIdApi,
  listMyResumesApi,
  saveJobApi,
} from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Job, Resume } from '../types/api';
import {
  formatDateVi,
  formatSalaryRange,
  JOB_STATUS_BADGE,
  WORK_MODE_LABELS,
} from '../utils/format';

export const JobDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();

  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [resumes, setResumes] = useState<Resume[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [coverLetter, setCoverLetter] = useState(
    'Kính gửi Quý công ty, em xin ứng tuyển vào vị trí này và mong muốn đóng góp năng lực chuyên môn.'
  );
  const [applying, setApplying] = useState(false);
  const [showApplyForm, setShowApplyForm] = useState(false);

  const loadJob = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await getJobByIdApi(id);
      setJob(data);
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  }, [id, showError]);

  useEffect(() => {
    void loadJob();
  }, [loadJob]);

  useEffect(() => {
    if (user?.role === 'CANDIDATE') {
      listMyResumesApi({ page: 1, limit: 50 })
        .then((res) => {
          setResumes(res.items);
          const def = res.items.find((r) => r.is_default) ?? res.items[0];
          if (def) setSelectedResumeId(def._id);
        })
        .catch(() => {
          // Bỏ qua nếu chưa có CV
        });
    }
  }, [user]);

  const handleSaveJob = async () => {
    if (!job) return;
    setSaving(true);
    try {
      await saveJobApi(job._id);
      showSuccess('Đã lưu tin tuyển dụng vào danh sách quan tâm', '201 Created');
    } catch (err) {
      showError(err, 'Không thể lưu tin');
    } finally {
      setSaving(false);
    }
  };

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job || !selectedResumeId) return;
    setApplying(true);
    try {
      const res = await applyJobApi({
        job_id: job._id,
        resume_id: selectedResumeId,
        cover_letter: coverLetter,
      });
      showSuccess(
        res.message || 'Nộp CV thành công (ACID Transaction)',
        `201 Created · applied_count=${res.data.job_applied_count}/${res.data.job_max_applications}`
      );
      setShowApplyForm(false);
      await loadJob();
    } catch (err) {
      showError(err, 'Nộp đơn thất bại (ACID Rollback)');
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 text-center text-sm text-slate-500">
        Đang tải chi tiết tin tuyển dụng...
      </div>
    );
  }

  if (!job) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <p className="text-base font-semibold text-slate-700">Không tìm thấy tin tuyển dụng.</p>
        <Link to="/" className="btn-primary mt-4">
          Quay về trang tìm việc
        </Link>
      </div>
    );
  }

  const statusMeta = JOB_STATUS_BADGE[job.status];
  const appliedPct = Math.min(
    100,
    Math.round((job.applied_count / Math.max(1, job.max_applications)) * 100)
  );
  const hiredPct = Math.min(
    100,
    Math.round((job.hired_count / Math.max(1, job.hiring_quota)) * 100)
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <Link
        to="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Quay lại kết quả tìm kiếm
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Main Job Detail */}
        <div className="space-y-5 lg:col-span-2">
          <div className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span
                  className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.cls}`}
                >
                  {statusMeta.label}
                </span>
                <h1 className="mt-2 text-2xl font-extrabold text-navy-900">{job.title}</h1>
              </div>
            </div>

            {/* Embedded Company Snapshot */}
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-navy-800 text-sm font-bold text-white">
                <Building2 className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-bold text-navy-900">
                    {job.company_snapshot.name}
                  </span>
                  <span className="shrink-0 rounded bg-tealbrand-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-tealbrand-700">
                    company_snapshot
                  </span>
                </div>
                <div className="mt-0.5 text-xs text-slate-600">
                  {job.location.address || job.location.city} · Trụ sở:{' '}
                  {job.company_snapshot.city || 'Việt Nam'}
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <DollarSign className="h-3.5 w-3.5 text-tealbrand-600" />
                  Mức lương
                </div>
                <div className="mt-1 text-sm font-bold text-tealbrand-700">
                  {formatSalaryRange(
                    job.salary_range.min,
                    job.salary_range.max,
                    job.salary_range.currency
                  )}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Briefcase className="h-3.5 w-3.5 text-navy-700" />
                  Hình thức làm việc
                </div>
                <div className="mt-1 text-sm font-bold text-navy-900">
                  {WORK_MODE_LABELS[job.work_mode]}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5 text-amber-600" />
                  Hạn nộp hồ sơ
                </div>
                <div className="mt-1 text-sm font-bold text-navy-900">
                  {formatDateVi(job.deadline)}
                </div>
              </div>
            </div>

            <div className="mt-5">
              <h2 className="text-sm font-bold text-navy-900">Kỹ năng yêu cầu (skills[])</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {job.skills.map((s) => (
                  <span
                    key={s}
                    className="rounded-full border border-tealbrand-200 bg-tealbrand-50 px-3 py-1 text-xs font-semibold text-tealbrand-700"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-5">
              <h2 className="text-sm font-bold text-navy-900">Mô tả công việc</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {job.description || 'Chưa có mô tả chi tiết.'}
              </p>
            </div>

            <div className="mt-5 flex items-center gap-2 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5" />
              <span>
                Địa điểm: {job.location.address ? `${job.location.address} — ` : ''}
                {job.location.city}
              </span>
            </div>
          </div>

          {/* Inline Apply CV Panel */}
          {showApplyForm && user?.role === 'CANDIDATE' && (
            <div className="card border-tealbrand-300 bg-tealbrand-50/40 p-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-navy-900">
                <Send className="h-4 w-4 text-tealbrand-600" />
                Nộp CV ứng tuyển (ACID Transaction — Luồng 1)
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Giao dịch nguyên tử kiểm tra <code className="font-mono">applied_count &lt; max_applications</code>{' '}
                và chống nộp trùng qua Compound Unique Index{' '}
                <code className="font-mono">(candidate_id, job_id)</code>.
              </p>

              {resumes.length === 0 ? (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  Bạn chưa có hồ sơ CV nào. Hãy tạo ít nhất 1 CV trước khi ứng tuyển.
                  <div className="mt-2">
                    <Link to="/candidate/resumes" className="btn-primary text-xs">
                      <FileText className="h-3.5 w-3.5" />
                      Đi tới trang Quản lý CV
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleApplySubmit} className="mt-4 space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Chọn phiên bản CV để nộp
                    </label>
                    <select
                      value={selectedResumeId}
                      onChange={(e) => setSelectedResumeId(e.target.value)}
                      className="input-base"
                      required
                    >
                      {resumes.map((r) => (
                        <option key={r._id} value={r._id}>
                          {r.title} {r.is_default ? '(Mặc định)' : ''} — [{r.skills.slice(0, 3).join(', ')}]
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Thư giới thiệu (cover_letter)
                    </label>
                    <textarea
                      rows={3}
                      value={coverLetter}
                      onChange={(e) => setCoverLetter(e.target.value)}
                      className="input-base"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <button type="submit" disabled={applying} className="btn-teal">
                      <Send className="h-4 w-4" />
                      {applying ? 'Đang chạy ACID Transaction...' : 'Xác nhận nộp CV'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowApplyForm(false)}
                      className="btn-secondary"
                    >
                      Hủy
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Right: Capacity Meters & Action Panel */}
        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900">
              <Shield className="h-4 w-4 text-tealbrand-600" />
              Chỉ tiêu &amp; Toàn vẹn ACID
            </h2>

            <div className="mt-4 space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600">
                    <Users className="mr-1 inline h-3.5 w-3.5" />
                    applied_count / max_applications
                  </span>
                  <span className="font-mono font-bold text-navy-900">
                    {job.applied_count} / {job.max_applications}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all ${
                      appliedPct >= 100 ? 'bg-rose-500' : 'bg-tealbrand-600'
                    }`}
                    style={{ width: `${appliedPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600">
                    <CheckCircle2 className="mr-1 inline h-3.5 w-3.5 text-emerald-600" />
                    hired_count / hiring_quota
                  </span>
                  <span className="font-mono font-bold text-emerald-700">
                    {job.hired_count} / {job.hiring_quota}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all"
                    style={{ width: `${hiredPct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Khi <code className="font-mono">hired_count === hiring_quota</code>, Transaction
                  Luồng 3 tự động chuyển tin sang <code className="font-mono">CLOSED</code>.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4">
              {user?.role === 'CANDIDATE' ? (
                <>
                  <button
                    type="button"
                    onClick={() => setShowApplyForm((v) => !v)}
                    disabled={job.status !== 'OPEN'}
                    className="btn-teal w-full py-2.5"
                  >
                    <Send className="h-4 w-4" />
                    {job.status === 'OPEN'
                      ? 'Nộp CV ứng tuyển (ACID)'
                      : `Tin đang ${job.status}`}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveJob}
                    disabled={saving}
                    className="btn-secondary w-full py-2.5"
                  >
                    <Bookmark className="h-4 w-4" />
                    {saving ? 'Đang lưu...' : 'Lưu tin quan tâm'}
                  </button>
                </>
              ) : !user ? (
                <Link to="/login" className="btn-primary w-full py-2.5">
                  Đăng nhập vai trò Ứng viên để nộp CV
                </Link>
              ) : (
                <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                  Đang đăng nhập với vai trò <strong>{user.role}</strong>. Chức năng Lưu tin &amp;
                  Nộp CV chỉ dành cho vai trò <code className="font-mono">CANDIDATE</code>.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
