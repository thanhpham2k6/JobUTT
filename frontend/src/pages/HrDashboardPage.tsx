import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Edit3,
  Plus,
  Save,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  analyticsApi,
  applicationsApi,
  companiesApi,
  interviewsApi,
  jobsApi,
} from '../api/endpoints';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type {
  Application,
  Company,
  FunnelItem,
  Interview,
  InterviewMode,
  Job,
  JobStatus,
  Resume,
  WorkMode,
} from '../types/api';
import { STATUS_BADGE_META, formatDateVn, formatSalaryVnd } from '../utils/visuals';

type HrTab = 'company' | 'jobs' | 'applicants' | 'interviews' | 'analytics';

export function HrDashboardPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<HrTab>('jobs');
  const [company, setCompany] = useState<Company | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobStatusFilter, setJobStatusFilter] = useState<JobStatus | ''>('');
  const [applications, setApplications] = useState<Application[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [funnel, setFunnel] = useState<FunnelItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Company Register / Edit form
  const [coTaxCode, setCoTaxCode] = useState('');
  const [coName, setCoName] = useState('');
  const [coLogoUrl, setCoLogoUrl] = useState('');
  const [coSize, setCoSize] = useState('50-200');
  const [coCity, setCoCity] = useState('Hà Nội');
  const [coAddress, setCoAddress] = useState('');
  const [coDesc, setCoDesc] = useState('');

  // Create / Edit Job Modal
  const [showJobModal, setShowJobModal] = useState(false);
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [jobTitle, setJobTitle] = useState('');
  const [jobDesc, setJobDesc] = useState('');
  const [jobSkills, setJobSkills] = useState('Node.js, MongoDB, TypeScript');
  const [jobCity, setJobCity] = useState('Hà Nội');
  const [jobAddress, setJobAddress] = useState('');
  const [jobMode, setJobMode] = useState<WorkMode>('HYBRID');
  const [jobStatus, setJobStatus] = useState<JobStatus>('OPEN');
  const [jobSalMin, setJobSalMin] = useState(18_000_000);
  const [jobSalMax, setJobSalMax] = useState(32_000_000);
  const [jobQuota, setJobQuota] = useState(2);
  const [jobDeadline, setJobDeadline] = useState('2026-12-31');

  // Review Applicant Drawer
  const [activeApp, setActiveApp] = useState<Application | null>(null);
  const [ivDate, setIvDate] = useState('2026-12-22');
  const [ivSlot, setIvSlot] = useState('09:00-10:00');
  const [ivMode, setIvMode] = useState<InterviewMode>('ONLINE');
  const [ivLink, setIvLink] = useState('https://meet.google.com/utt-job-interview');
  const [ivNotes, setIvNotes] = useState('Vui lòng chuẩn bị laptop để trao đổi dự án.');
  const [hireNote, setHireNote] = useState('Ứng viên đạt yêu cầu chuyên môn — Chốt tuyển!');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      if (user?.company_id) {
        const [co, jobsRes, appsRes, intsRes, funnelRes] = await Promise.all([
          companiesApi.getById(user.company_id),
          jobsApi.list({ company_id: user.company_id, limit: 50 }),
          applicationsApi.list({ limit: 50 }),
          interviewsApi.list({ limit: 50 }),
          analyticsApi.funnel({ limit: 20 }).catch(() => ({ data: [] as FunnelItem[] })),
        ]);
        setCompany(co);
        setCoName(co.name || '');
        setCoLogoUrl(co.logo_url || '');
        setCoSize(co.size || '');
        setCoCity(co.city || 'Hà Nội');
        setCoAddress(co.address || '');
        setCoDesc(co.description || '');
        setJobs(jobsRes.data || []);
        setApplications(appsRes.data || []);
        setInterviews(intsRes.data || []);
        setFunnel(funnelRes.data || []);
      } else {
        setCompany(null);
        setTab('company');
      }
    } catch (err) {
      showToast('Lỗi tải dữ liệu HR', extractApiError(err).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [user?.company_id, showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleRegisterCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await companiesApi.create({
        tax_code: coTaxCode.trim(),
        name: coName.trim(),
        logo_url: coLogoUrl.trim(),
        size: coSize.trim(),
        city: coCity.trim(),
        address: coAddress.trim(),
        description: coDesc.trim(),
      });
      showToast('Đã đăng ký doanh nghiệp', res.message, 'success');
      await refreshUser();
      await loadAll();
    } catch (err) {
      showToast('Đăng ký doanh nghiệp thất bại', extractApiError(err).message, 'error');
    }
  };

  const handleUpdateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;
    try {
      const res = await companiesApi.update(company._id, {
        name: coName.trim(),
        logo_url: coLogoUrl.trim(),
        size: coSize.trim(),
        city: coCity.trim(),
        address: coAddress.trim(),
        description: coDesc.trim(),
      });
      showToast(
        'Đã cập nhật & đồng bộ snapshot',
        `${res.message} (Mongoose Hook tự đồng bộ company_snapshot sang toàn bộ tin)`,
        'success'
      );
      await loadAll();
    } catch (err) {
      showToast('Cập nhật doanh nghiệp thất bại', extractApiError(err).message, 'error');
    }
  };

  const openCreateJobModal = () => {
    setEditingJobId(null);
    setJobTitle('');
    setJobDesc('');
    setJobSkills('Node.js, MongoDB, TypeScript');
    setJobCity(company?.city || 'Hà Nội');
    setJobAddress(company?.address || '');
    setJobMode('HYBRID');
    setJobStatus('OPEN');
    setJobSalMin(18_000_000);
    setJobSalMax(32_000_000);
    setJobQuota(2);
    setJobDeadline('2026-12-31');
    setShowJobModal(true);
  };

  const openEditJobModal = (j: Job) => {
    setEditingJobId(j._id);
    setJobTitle(j.title);
    setJobDesc(j.description || '');
    setJobSkills((j.skills || []).join(', '));
    setJobCity(j.location?.city || 'Hà Nội');
    setJobAddress(j.location?.address || '');
    setJobMode(j.work_mode);
    setJobStatus(j.status);
    setJobSalMin(j.salary_range?.min || 0);
    setJobSalMax(j.salary_range?.max || 0);
    setJobQuota(j.hiring_quota || 1);
    setJobDeadline(j.deadline ? String(j.deadline).slice(0, 10) : '2026-12-31');
    setShowJobModal(true);
  };

  const handleSaveJob = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title: jobTitle.trim(),
      description: jobDesc.trim(),
      skills: jobSkills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      salary_range: { min: Number(jobSalMin), max: Number(jobSalMax), currency: 'VND' },
      location: { city: jobCity.trim(), address: jobAddress.trim() },
      work_mode: jobMode,
      hiring_quota: Number(jobQuota),
      max_applications: 200,
      deadline: jobDeadline,
      status: jobStatus,
    };
    try {
      if (editingJobId) {
        const res = await jobsApi.update(editingJobId, payload);
        showToast('Đã cập nhật tin tuyển dụng', res.message, 'success');
      } else {
        const res = await jobsApi.create(payload);
        showToast('Đăng tin tuyển dụng thành công', res.message, 'success');
      }
      setShowJobModal(false);
      await loadAll();
    } catch (err) {
      showToast('Không thể lưu tin tuyển dụng', extractApiError(err).message, 'error');
    }
  };

  const handleDeleteJob = async (j: Job) => {
    if (!window.confirm(`Xác nhận xóa tin "${j.title}"?`)) return;
    try {
      const res = await jobsApi.remove(j._id);
      showToast('Đã xóa tin tuyển dụng', res.message, 'info');
      await loadAll();
    } catch (err) {
      showToast('Không thể xóa tin', extractApiError(err).message, 'error');
    }
  };

  const handleScheduleInterview = async () => {
    if (!activeApp) return;
    try {
      const res = await interviewsApi.schedule({
        application_id: activeApp._id,
        interview_date: ivDate,
        time_slot: ivSlot.trim(),
        mode: ivMode,
        location_or_link: ivLink.trim(),
        notes: ivNotes.trim(),
      });
      showToast('Đặt lịch phỏng vấn thành công (ACID #2)', res.message, 'success');
      setActiveApp(null);
      await loadAll();
    } catch (err) {
      const e = extractApiError(err);
      showToast(
        e.status === 409 ? 'Trùng lịch phỏng vấn (409 PUQ)' : 'Đặt lịch thất bại',
        e.message,
        'error'
      );
    }
  };

  const handleHire = async () => {
    if (!activeApp) return;
    try {
      const res = await applicationsApi.hire(activeApp._id, hireNote.trim());
      showToast('Chốt HIRED thành công (ACID #3)', res.message, 'success');
      setActiveApp(null);
      await loadAll();
    } catch (err) {
      showToast('Không thể chốt HIRED', extractApiError(err).message, 'error');
    }
  };

  const handleInterviewStatus = async (
    id: string,
    status: 'COMPLETED' | 'CANCELLED',
    result?: 'PASS' | 'FAIL'
  ) => {
    try {
      const res = await interviewsApi.updateStatus(id, { status, result });
      showToast('Cập nhật lịch phỏng vấn', res.message, 'success');
      await loadAll();
    } catch (err) {
      showToast('Lỗi cập nhật lịch', extractApiError(err).message, 'error');
    }
  };

  const filteredJobs = jobs.filter((j) => !jobStatusFilter || j.status === jobStatusFilter);

  const funnelChartData = [
    { stage: 'APPLIED', count: funnel.reduce((s, f) => s + (f.by_status?.APPLIED || 0), 0) },
    { stage: 'SCREENING', count: funnel.reduce((s, f) => s + (f.by_status?.SCREENING || 0), 0) },
    { stage: 'INTERVIEW', count: funnel.reduce((s, f) => s + (f.by_status?.INTERVIEW || 0), 0) },
    { stage: 'OFFER', count: funnel.reduce((s, f) => s + (f.by_status?.OFFER || 0), 0) },
    { stage: 'HIRED', count: funnel.reduce((s, f) => s + (f.by_status?.HIRED || 0), 0) },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header Banner */}
      <div className="utt-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold">
              🏢 Cổng Nhà Tuyển Dụng {company ? `— ${company.name}` : ''}
            </h1>
            {company && (
              <span
                className={`${
                  company.verified_status === 'VERIFIED'
                    ? 'badge-ok'
                    : company.verified_status === 'REJECTED'
                    ? 'badge-err'
                    : 'badge-orange'
                } text-xs px-2.5 py-0.5 rounded-full font-semibold`}
              >
                {company.verified_status} · MST {company.tax_code}
              </span>
            )}
          </div>
          <p className="text-xs utt-muted">
            {company
              ? company.verified_status === 'VERIFIED'
                ? 'Doanh nghiệp đã xác thực — đầy đủ quyền đăng/sửa/xóa tin, đặt lịch phỏng vấn (ACID), chốt HIRED và xem thống kê phễu.'
                : 'Hồ sơ doanh nghiệp đang chờ ADMIN duyệt VERIFIED trước khi có thể đăng tin.'
              : 'Hãy đăng ký hồ sơ doanh nghiệp theo Mã số thuế để bắt đầu tuyển dụng.'}
          </p>
        </div>

        {company && (
          <button
            type="button"
            onClick={openCreateJobModal}
            className="px-5 py-2.5 rounded-full btn-utt-orange text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Đăng tin tuyển dụng
          </button>
        )}
      </div>

      {/* Tabs */}
      {company && (
        <div className="flex flex-wrap gap-2 text-xs">
          {(
            [
              { id: 'jobs', label: `Tin tuyển dụng (${jobs.length})`, icon: Briefcase },
              { id: 'applicants', label: `Duyệt ứng viên (${applications.length})`, icon: Users },
              { id: 'interviews', label: `Lịch phỏng vấn (${interviews.length})`, icon: Calendar },
              { id: 'analytics', label: `Thống kê Phễu Views (${funnel.length})`, icon: BarChart3 },
              { id: 'company', label: 'Hồ sơ doanh nghiệp', icon: Building2 },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`utt-pill px-4 py-2 rounded-full font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                  tab === t.id ? 'active' : ''
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="utt-card rounded-2xl p-10 text-center text-xs utt-subtle">
          Đang tải dữ liệu doanh nghiệp...
        </div>
      ) : !company ? (
        <form
          onSubmit={handleRegisterCompany}
          className="utt-card rounded-3xl p-6 max-w-2xl space-y-4 text-xs"
        >
          <h2 className="font-bold text-base">Đăng ký Hồ sơ Doanh nghiệp mới</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold block mb-1">Mã số thuế (Unique Index) *</label>
              <input
                required
                minLength={5}
                value={coTaxCode}
                onChange={(e) => setCoTaxCode(e.target.value)}
                placeholder="VD: 0109876543"
                className="w-full px-3.5 py-2 rounded-xl utt-surface"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Tên doanh nghiệp *</label>
              <input
                required
                minLength={2}
                value={coName}
                onChange={(e) => setCoName(e.target.value)}
                placeholder="Công ty CP Công nghệ Fintech Việt"
                className="w-full px-3.5 py-2 rounded-xl utt-surface"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Thành phố</label>
              <input
                value={coCity}
                onChange={(e) => setCoCity(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl utt-surface"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Địa chỉ trụ sở</label>
              <input
                value={coAddress}
                onChange={(e) => setCoAddress(e.target.value)}
                placeholder="Tầng 12 Keangnam, Nam Từ Liêm"
                className="w-full px-3.5 py-2 rounded-xl utt-surface"
              />
            </div>
          </div>
          <div>
            <label className="font-semibold block mb-1">Giới thiệu doanh nghiệp</label>
            <textarea
              rows={3}
              value={coDesc}
              onChange={(e) => setCoDesc(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl utt-surface"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-full btn-utt-blue font-bold cursor-pointer"
          >
            Gửi hồ sơ chờ Admin xác thực
          </button>
        </form>
      ) : tab === 'jobs' ? (
        <div className="space-y-3">
          {/* Job Status Filter */}
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(['', 'OPEN', 'DRAFT', 'CLOSED', 'EXPIRED'] as const).map((st) => (
              <button
                key={st || 'ALL'}
                type="button"
                onClick={() => setJobStatusFilter(st)}
                className={`utt-pill px-3 py-1 rounded-full font-medium cursor-pointer ${
                  jobStatusFilter === st ? 'active' : ''
                }`}
              >
                {st || 'Tất cả'} (
                {st ? jobs.filter((j) => j.status === st).length : jobs.length})
              </button>
            ))}
          </div>

          <div className="utt-card rounded-2xl divide-y utt-divider text-xs">
            {filteredJobs.length === 0 ? (
              <div className="p-8 text-center utt-subtle">
                Chưa có tin tuyển dụng nào ở trạng thái này.
              </div>
            ) : (
              filteredJobs.map((j) => (
                <div
                  key={j._id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="font-bold text-sm">{j.title}</div>
                    <div className="utt-muted">
                      📍 {j.location.city} · {j.work_mode} · 💰{' '}
                      {formatSalaryVnd(j.salary_range.min, j.salary_range.max)} · Chỉ tiêu:{' '}
                      <strong>
                        {j.hired_count}/{j.hiring_quota}
                      </strong>{' '}
                      · {j.applied_count} đơn · Hạn {formatDateVn(j.deadline)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`${
                        j.status === 'OPEN'
                          ? 'badge-ok'
                          : j.status === 'DRAFT'
                          ? 'badge-orange'
                          : 'badge-gray'
                      } px-2.5 py-0.5 rounded-full font-semibold`}
                    >
                      {j.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditJobModal(j)}
                      className="px-3 py-1.5 rounded-full badge-blue font-semibold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteJob(j)}
                      className="px-3 py-1.5 rounded-full badge-err font-semibold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Xóa
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : tab === 'applicants' ? (
        <div className="space-y-3">
          {applications.length === 0 ? (
            <div className="utt-card rounded-2xl p-8 text-center text-xs utt-subtle">
              Chưa có ứng viên nào nộp đơn vào tin của {company.name}.
            </div>
          ) : (
            applications.map((app) => {
              const cand = typeof app.candidate_id === 'object' ? app.candidate_id : null;
              const job = typeof app.job_id === 'object' ? (app.job_id as Job) : null;
              const meta = STATUS_BADGE_META[app.status] || STATUS_BADGE_META.APPLIED;
              return (
                <div
                  key={app._id}
                  className="utt-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm">
                        {cand?.full_name || `Ứng viên #${String(app.candidate_id).slice(-6)}`}
                      </span>
                      <span
                        className={`${meta.badgeClass} px-2.5 py-0.2 rounded-full font-semibold`}
                      >
                        {app.status}
                      </span>
                    </div>
                    <div className="utt-muted">
                      {cand?.email ? `${cand.email} · ` : ''}Vị trí:{' '}
                      <strong>{job?.title || String(app.job_id)}</strong> · Nộp ngày{' '}
                      {formatDateVn(app.created_at)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveApp(app)}
                    className="px-4 py-2 rounded-full btn-utt-orange font-semibold cursor-pointer"
                  >
                    Xem CV · Hẹn lịch · HIRED
                  </button>
                </div>
              );
            })
          )}
        </div>
      ) : tab === 'interviews' ? (
        <div className="space-y-3 text-xs">
          {interviews.length === 0 ? (
            <div className="utt-card rounded-2xl p-8 text-center utt-subtle">
              Chưa có lịch phỏng vấn nào.
            </div>
          ) : (
            interviews.map((iv) => {
              const job = typeof iv.job_id === 'object' ? iv.job_id : null;
              const cand = typeof iv.candidate_id === 'object' ? iv.candidate_id : null;
              return (
                <div
                  key={iv._id}
                  className="utt-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="font-bold text-sm">
                      🕒 {formatDateVn(iv.interview_date)} ({iv.time_slot}) —{' '}
                      {cand?.full_name || 'Ứng viên'}
                    </div>
                    <div className="utt-muted">
                      {job?.title || 'Vị trí tuyển dụng'} · {iv.mode} · {iv.location_or_link}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`${
                        iv.status === 'COMPLETED'
                          ? 'badge-ok'
                          : iv.status === 'CANCELLED'
                          ? 'badge-err'
                          : 'badge-orange'
                      } px-2.5 py-0.5 rounded-full font-semibold`}
                    >
                      {iv.status} {iv.result !== 'PENDING' ? `· ${iv.result}` : ''}
                    </span>
                    {iv.status === 'SCHEDULED' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleInterviewStatus(iv._id, 'COMPLETED', 'PASS')}
                          className="px-3 py-1.5 rounded-full badge-ok font-semibold cursor-pointer"
                        >
                          ✓ Hoàn thành (PASS)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInterviewStatus(iv._id, 'CANCELLED')}
                          className="px-3 py-1.5 rounded-full badge-err font-semibold cursor-pointer"
                        >
                          Hủy lịch
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : tab === 'analytics' ? (
        /* HR Company-Scoped Analytics View (v_recruitment_funnel via jobutt_report_ro) */
        <div className="space-y-5">
          <div className="utt-card rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="font-bold text-base">
                📊 Thống kê Phễu tuyển dụng riêng của {company.name} (<code>v_recruitment_funnel</code>)
              </h2>
              <p className="text-xs utt-subtle">
                Đọc qua tài khoản chỉ đọc <code>jobutt_report_ro</code> và tự động cô lập theo{' '}
                <code>company_id</code> của doanh nghiệp bạn
              </p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={funnelChartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="stage" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="count" name="Số đơn" fill="#14539A" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="utt-card rounded-2xl overflow-x-auto text-xs">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b utt-divider utt-surface">
                  <th className="p-3 font-semibold">Tin tuyển dụng</th>
                  <th className="p-3 font-semibold">Tổng đơn</th>
                  <th className="p-3 font-semibold">Lịch PV</th>
                  <th className="p-3 font-semibold">Tỷ lệ PV</th>
                  <th className="p-3 font-semibold">Tỷ lệ HIRED</th>
                </tr>
              </thead>
              <tbody className="divide-y utt-divider">
                {funnel.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center utt-subtle">
                      Chưa có dữ liệu phễu tuyển dụng cho doanh nghiệp này.
                    </td>
                  </tr>
                ) : (
                  funnel.map((row) => (
                    <tr key={row.job_id}>
                      <td className="p-3 font-semibold">{row.job_title}</td>
                      <td className="p-3">{row.total_applications}</td>
                      <td className="p-3">{row.scheduled_interviews}</td>
                      <td className="p-3">
                        <span className="badge-blue px-2 py-0.5 rounded-full font-semibold">
                          {row.interview_rate_pct}%
                        </span>
                      </td>
                      <td className="p-3">
                        <span className="badge-ok px-2 py-0.5 rounded-full font-semibold">
                          {row.hire_rate_pct}%
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Editable Company Profile (triggers Mongoose Hook company_snapshot sync!) */
        <form
          onSubmit={handleUpdateCompany}
          className="utt-card rounded-2xl p-6 space-y-4 text-xs max-w-2xl"
        >
          <div className="flex items-center justify-between border-b utt-divider pb-3">
            <div>
              <h2 className="font-bold text-base">Cập nhật Hồ sơ Doanh nghiệp</h2>
              <p className="utt-subtle mt-0.5">
                Khi lưu, Mongoose Hook tự động đồng bộ <code>company_snapshot</code> sang các tin tuyển dụng
              </p>
            </div>
            <span className="badge-ok px-2.5 py-0.5 rounded-full font-semibold inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> {company.verified_status}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold block mb-1">Mã số thuế (không đổi)</label>
              <input
                disabled
                value={company.tax_code}
                className="w-full px-3.5 py-2 rounded-xl utt-surface opacity-70"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Tên doanh nghiệp *</label>
              <input
                required
                value={coName}
                onChange={(e) => setCoName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl utt-surface"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Thành phố</label>
              <input
                value={coCity}
                onChange={(e) => setCoCity(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl utt-surface"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Quy mô nhân sự</label>
              <input
                value={coSize}
                onChange={(e) => setCoSize(e.target.value)}
                placeholder="VD: 100-500"
                className="w-full px-3.5 py-2 rounded-xl utt-surface"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold block mb-1">Địa chỉ trụ sở</label>
              <input
                value={coAddress}
                onChange={(e) => setCoAddress(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl utt-surface"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold block mb-1">URL Ảnh Logo (tùy chọn)</label>
              <input
                value={coLogoUrl}
                onChange={(e) => setCoLogoUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2 rounded-xl utt-surface"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold block mb-1">Mô tả doanh nghiệp</label>
              <textarea
                rows={3}
                value={coDesc}
                onChange={(e) => setCoDesc(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl utt-surface"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-full btn-utt-blue font-bold cursor-pointer inline-flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" /> Lưu &amp; Đồng bộ company_snapshot
          </button>
        </form>
      )}

      {/* Modal: Create / Edit Job */}
      {showJobModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleSaveJob}
            className="utt-card rounded-3xl max-w-lg w-full p-6 space-y-3.5 shadow-2xl text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b utt-divider pb-3">
              <h3 className="font-bold text-base">
                {editingJobId ? 'Chỉnh sửa tin tuyển dụng' : 'Đăng tin tuyển dụng mới'}
              </h3>
              <button
                type="button"
                onClick={() => setShowJobModal(false)}
                className="w-8 h-8 rounded-full utt-surface flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="font-semibold block mb-1">Tiêu đề tin *</label>
              <input
                required
                minLength={3}
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="VD: Backend Node.js + MongoDB Developer"
                className="w-full px-3.5 py-2 rounded-xl utt-surface"
              />
            </div>

            <div>
              <label className="font-semibold block mb-1">Kỹ năng (cách nhau dấu phẩy)</label>
              <input
                value={jobSkills}
                onChange={(e) => setJobSkills(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl utt-surface"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="font-semibold block mb-1">Thành phố *</label>
                <input
                  required
                  value={jobCity}
                  onChange={(e) => setJobCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl utt-surface"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Hình thức</label>
                <select
                  value={jobMode}
                  onChange={(e) => setJobMode(e.target.value as WorkMode)}
                  className="w-full px-3 py-2 rounded-xl utt-surface"
                >
                  <option value="HYBRID">HYBRID</option>
                  <option value="REMOTE">REMOTE</option>
                  <option value="ONSITE">ONSITE</option>
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Trạng thái</label>
                <select
                  value={jobStatus}
                  onChange={(e) => setJobStatus(e.target.value as JobStatus)}
                  className="w-full px-3 py-2 rounded-xl utt-surface"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold block mb-1">Lương Min (VNĐ)</label>
                <input
                  type="number"
                  min={0}
                  value={jobSalMin}
                  onChange={(e) => setJobSalMin(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-xl utt-surface"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Lương Max (VNĐ)</label>
                <input
                  type="number"
                  min={0}
                  value={jobSalMax}
                  onChange={(e) => setJobSalMax(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-xl utt-surface"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold block mb-1">Chỉ tiêu tuyển</label>
                <input
                  type="number"
                  min={1}
                  value={jobQuota}
                  onChange={(e) => setJobQuota(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-xl utt-surface"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Hạn nộp</label>
                <input
                  type="date"
                  required
                  value={jobDeadline}
                  onChange={(e) => setJobDeadline(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl utt-surface"
                />
              </div>
            </div>

            <div>
              <label className="font-semibold block mb-1">Địa chỉ làm việc</label>
              <input
                value={jobAddress}
                onChange={(e) => setJobAddress(e.target.value)}
                placeholder="Tầng 12 Keangnam..."
                className="w-full px-3.5 py-2 rounded-xl utt-surface"
              />
            </div>

            <div>
              <label className="font-semibold block mb-1">Mô tả công việc</label>
              <textarea
                rows={3}
                value={jobDesc}
                onChange={(e) => setJobDesc(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl utt-surface"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowJobModal(false)}
                className="px-4 py-2 rounded-full utt-surface cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full btn-utt-orange font-bold cursor-pointer"
              >
                {editingJobId ? 'Lưu cập nhật' : 'Đăng tin ngay'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Drawer: Inspect Applicant CV + Schedule Interview + Hire */}
      {activeApp && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/55">
          <div className="utt-card border-l w-full max-w-xl h-full overflow-y-auto p-6 space-y-5 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b utt-divider pb-3">
              <h3 className="font-bold text-base">Duyệt hồ sơ · Đặt lịch PV · Chốt HIRED</h3>
              <button
                type="button"
                onClick={() => setActiveApp(null)}
                className="px-3 py-1.5 rounded-full utt-surface cursor-pointer"
              >
                ✕ Đóng
              </button>
            </div>

            {(() => {
              const cand =
                typeof activeApp.candidate_id === 'object' ? activeApp.candidate_id : null;
              const cv =
                typeof activeApp.resume_id === 'object' ? (activeApp.resume_id as Resume) : null;
              return (
                <>
                  <div className="p-4 rounded-2xl box-utt-blue space-y-1">
                    <div className="font-bold text-base">{cand?.full_name || 'Ứng viên'}</div>
                    {cand?.email && <div className="utt-muted">{cand.email}</div>}
                    <div>
                      Trạng thái hiện tại: <strong>{activeApp.status}</strong>
                    </div>
                  </div>

                  {cv && (
                    <div className="p-4 rounded-2xl utt-surface space-y-2">
                      <div className="font-bold text-sm">📄 {cv.title}</div>
                      {cv.summary && <p className="utt-muted leading-relaxed">{cv.summary}</p>}
                      {cv.skills?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {cv.skills.map((s) => (
                            <span key={s} className="badge-blue px-2.5 py-0.5 rounded-full">
                              {s}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {activeApp.cover_letter && (
                    <div className="p-3.5 rounded-xl box-utt-orange">
                      <strong>Thư giới thiệu:</strong> &ldquo;{activeApp.cover_letter}&rdquo;
                    </div>
                  )}

                  <div className="p-4 rounded-2xl utt-surface space-y-3">
                    <div className="font-bold text-sm">
                      1. Đặt lịch phỏng vấn (ACID #2 · Chống trùng ca 2 PUQ)
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={ivDate}
                        onChange={(e) => setIvDate(e.target.value)}
                        className="px-3 py-2 rounded-xl utt-card"
                      />
                      <input
                        value={ivSlot}
                        onChange={(e) => setIvSlot(e.target.value)}
                        placeholder="09:00-10:00"
                        className="px-3 py-2 rounded-xl utt-card"
                      />
                      <select
                        value={ivMode}
                        onChange={(e) => setIvMode(e.target.value as InterviewMode)}
                        className="px-3 py-2 rounded-xl utt-card"
                      >
                        <option value="ONLINE">ONLINE (Meet/Zoom)</option>
                        <option value="OFFLINE">OFFLINE (Văn phòng)</option>
                      </select>
                      <input
                        value={ivLink}
                        onChange={(e) => setIvLink(e.target.value)}
                        placeholder="Link hoặc địa chỉ"
                        className="px-3 py-2 rounded-xl utt-card"
                      />
                    </div>
                    <input
                      value={ivNotes}
                      onChange={(e) => setIvNotes(e.target.value)}
                      placeholder="Ghi chú cho ứng viên..."
                      className="w-full px-3 py-2 rounded-xl utt-card"
                    />
                    <button
                      type="button"
                      onClick={handleScheduleInterview}
                      className="w-full py-2.5 rounded-full btn-utt-blue font-bold cursor-pointer"
                    >
                      📅 Đặt lịch phỏng vấn
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl box-utt-orange space-y-3">
                    <div className="font-bold text-sm">
                      2. Chốt trúng tuyển HIRED (ACID #3 · Tự động đóng tin khi đủ chỉ tiêu)
                    </div>
                    <input
                      value={hireNote}
                      onChange={(e) => setHireNote(e.target.value)}
                      placeholder="Ghi chú chốt tuyển..."
                      className="w-full px-3 py-2 rounded-xl utt-card"
                    />
                    <button
                      type="button"
                      onClick={handleHire}
                      className="w-full py-2.5 rounded-full badge-ok font-bold cursor-pointer"
                    >
                      ✅ Xác nhận Chốt HIRED
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
