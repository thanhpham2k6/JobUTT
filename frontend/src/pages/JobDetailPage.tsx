import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  DollarSign,
  ExternalLink,
  FileText,
  Hash,
  Heart,
  Info,
  Lightbulb,
  Link2,
  MapPin,
  Medal,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  applyJobApi,
  getCompanyByIdApi,
  getJobByIdApi,
  listMyResumesApi,
  listSavedJobsApi,
  saveJobApi,
  searchJobsApi,
  unsaveJobApi,
} from '../api/services';
import { CompanyLogo } from '../components/CompanyLogo';
import { ResumePreview } from '../components/ResumePreview';
import { applicationBlockedReason } from '../utils/application';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Company, Job, Resume } from '../types/api';
import {
  formatDateVi,
  formatSalaryRange,
  JOB_STATUS_BADGE,
  ROLE_LABELS,
  WORK_MODE_LABELS,
} from '../utils/format';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Suy ra cấp bậc từ tiền tố tiêu đề tin (Intern / Junior / Middle / Senior / Lead). */
function deriveLevel(title: string): string {
  const t = title.toLowerCase();
  if (/\bintern|thực tập/.test(t)) return 'Thực tập sinh';
  if (/\bfresher/.test(t)) return 'Mới tốt nghiệp';
  if (/\bjunior/.test(t)) return 'Nhân viên (Junior)';
  if (/\bmiddle/.test(t)) return 'Nhân viên (Middle)';
  if (/\bsenior/.test(t)) return 'Chuyên viên cấp cao (Senior)';
  if (/\blead|trưởng nhóm/.test(t)) return 'Trưởng nhóm (Lead)';
  if (/manager|quản lý/.test(t)) return 'Quản lý';
  return 'Nhân viên';
}

const PROTECTED_DOT = '\u0000';
const ABBREV_REGEX =
  /\b(TP|Tp|ThS|TS|PGS|GS|KS|CN|BS|Q|P|TX|TT|Mr|Mrs|Ms|Dr|Prof|Jr|Sr|St|No|vs|vd|VD)\./g;

function splitSentences(text: string): string[] {
  return text.split(/\r?\n+/).flatMap((rawLine) => {
    const cleaned = rawLine
      .trim()
      .replace(/^[-•*+]\s+/, '')
      .replace(/^\d+[.)]\s+/, '');
    if (!cleaned) return [];
    const safe = cleaned
      .replace(/\bv\.v\./gi, `v${PROTECTED_DOT}v${PROTECTED_DOT}`)
      .replace(ABBREV_REGEX, `$1${PROTECTED_DOT}`);
    return safe
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.replace(/\u0000/g, '.').trim())
      .filter(Boolean);
  });
}

function timeAgoVi(value: string): string {
  const diff = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(diff) || diff < 0) return 'vừa xong';
  const h = Math.floor(diff / 3_600_000);
  if (h < 1) return 'vừa xong';
  if (h < 24) return `${h} giờ trước`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} ngày trước`;
  const w = Math.floor(d / 7);
  if (w < 5) return `${w} tuần trước`;
  return `${Math.floor(d / 30)} tháng trước`;
}

function daysLeft(deadline: string): number {
  return Math.ceil((new Date(deadline).getTime() - Date.now()) / 86_400_000);
}

const SectionTitle: React.FC<{ children: React.ReactNode; right?: React.ReactNode }> = ({
  children,
  right,
}) => (
  <div className="mb-4 flex items-center justify-between gap-3">
    <h2 className="border-l-[5px] border-utt-600 pl-3 text-lg font-bold leading-6 text-navy-900">
      {children}
    </h2>
    {right}
  </div>
);

const InfoBadge: React.FC<{
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
  tone?: 'utt' | 'slate';
}> = ({ icon: Icon, label, value, tone = 'utt' }) => (
  <div className="flex items-center gap-3">
    <span
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
        tone === 'utt' ? 'bg-gradient-to-br from-utt-500 to-utt-700 text-white' : 'bg-slate-100 text-slate-500'
      }`}
    >
      <Icon className="h-5 w-5" />
    </span>
    <div className="min-w-0">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="truncate text-sm font-bold text-navy-900">{value}</div>
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export const JobDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  // Khi đổi tài khoản hoặc tin, không giữ lại hồ sơ đã chọn và thư của phiên trước.
  return <JobDetail key={`${id}-${user?._id}`} id={id} />;
};

const JobDetail: React.FC<{ id?: string }> = ({ id }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showSuccess, showError, showInfo } = useToast();

  const [job, setJob] = useState<Job | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [related, setRelated] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);

  const [isSaved, setIsSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const [resumes, setResumes] = useState<Resume[]>([]);
  const [loadingResumes, setLoadingResumes] = useState(false);
  const [resumeLoadFailed, setResumeLoadFailed] = useState(false);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [applying, setApplying] = useState(false);
  const [showApplyForm, setShowApplyForm] = useState(false);

  const [showStickyBar, setShowStickyBar] = useState(false);
  const [activeTab, setActiveTab] = useState<'detail' | 'related'>('detail');

  const headerRef = useRef<HTMLDivElement | null>(null);
  const detailRef = useRef<HTMLDivElement | null>(null);
  const relatedRef = useRef<HTMLDivElement | null>(null);
  const applyRef = useRef<HTMLDivElement | null>(null);
  const stickyBarRef = useRef<HTMLDivElement | null>(null);

  /* ---------------- Data loading ---------------- */
  const loadJob = useCallback(async (signal?: AbortSignal) => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await getJobByIdApi(id, signal);
      if (!signal?.aborted) setJob(data);
    } catch (err) {
      if (!signal?.aborted) showError(err);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [id, showError]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    setShowApplyForm(false);
    const controller = new AbortController();
    void loadJob(controller.signal);
    return () => controller.abort();
  }, [loadJob]);

  // Hồ sơ doanh nghiệp + việc làm liên quan
  useEffect(() => {
    if (!job) return;
    let cancelled = false;

    getCompanyByIdApi(job.company_snapshot.company_id)
      .then((c) => !cancelled && setCompany(c))
      .catch(() => !cancelled && setCompany(null));

    searchJobsApi({
      skill: job.skills[0],
      status: 'OPEN',
      page: 1,
      limit: 7,
    })
      .then((res) => {
        if (cancelled) return;
        setRelated(res.data.results.items.filter((j) => j._id !== job._id).slice(0, 6));
      })
      .catch(() => !cancelled && setRelated([]));

    return () => {
      cancelled = true;
    };
  }, [job]);

  // CV + trạng thái đã lưu (chỉ Ứng viên)
  useEffect(() => {
    if (user?.role !== 'CANDIDATE') {
      setIsSaved(false);
      return;
    }
    let cancelled = false;
    setLoadingResumes(true);
    setResumeLoadFailed(false);
    listMyResumesApi({ page: 1, limit: 50 })
      .then((res) => {
        if (cancelled) return;
        setResumes(res.items);
        const def = res.items.find((r) => r.is_default) ?? res.items[0];
        if (def) setSelectedResumeId(def._id);
      })
      .catch((err) => {
        if (cancelled) return;
        setResumeLoadFailed(true);
        showError(err, 'Không thể tải danh sách CV');
      })
      .finally(() => {
        if (!cancelled) setLoadingResumes(false);
      });
    return () => { cancelled = true; };
  }, [user?.role, showError]);

  useEffect(() => {
    if (user?.role !== 'CANDIDATE' || !id) return;
    listSavedJobsApi({ page: 1, limit: 100 })
      .then((res) => {
        const found = res.items.some((it) =>
          typeof it.job_id === 'string' ? it.job_id === id : it.job_id?._id === id
        );
        setIsSaved(found);
      })
      .catch(() => {
        // không chặn trải nghiệm
      });
  }, [user, id]);

  /* ---------------- Sticky bar + scroll-spy ---------------- */
  useEffect(() => {
    const onScroll = () => {
      const header = headerRef.current;
      if (header) setShowStickyBar(header.getBoundingClientRect().bottom < 0);
      const rel = relatedRef.current;
      if (rel) setActiveTab(rel.getBoundingClientRect().top < 140 ? 'related' : 'detail');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [job]);

  useEffect(() => {
    if (showStickyBar) {
      document.body.dataset.jobSticky = 'true';
    } else {
      delete document.body.dataset.jobSticky;
    }
    if (stickyBarRef.current) {
      (stickyBarRef.current as HTMLElement & { inert?: boolean }).inert = !showStickyBar;
    }
    return () => {
      delete document.body.dataset.jobSticky;
    };
  }, [showStickyBar]);

  const scrollToRef = (ref: React.RefObject<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY - 72;
    window.scrollTo({ top: y, behavior: 'smooth' });
  };

  /* ---------------- Actions ---------------- */
  const requireCandidate = (action: string): boolean => {
    if (!user) {
      showInfo(`Vui lòng đăng nhập tài khoản Ứng viên để ${action}.`);
      navigate('/login', { state: { from: `/jobs/${id}` } });
      return false;
    }
    if (user.role !== 'CANDIDATE') {
      showInfo(`Chỉ tài khoản Ứng viên mới có thể ${action}.`);
      return false;
    }
    return true;
  };

  const handleToggleSave = async () => {
    if (!job || !requireCandidate('lưu tin tuyển dụng') || saving) return;
    setSaving(true);
    try {
      if (isSaved) {
        await unsaveJobApi(job._id);
        setIsSaved(false);
        showInfo('Đã bỏ lưu tin tuyển dụng.');
      } else {
        await saveJobApi(job._id);
        setIsSaved(true);
        showSuccess('Đã lưu tin tuyển dụng vào danh sách của bạn!');
      }
    } catch (err) {
      showError(err, 'Không thể lưu tin');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenApply = () => {
    if (!job || !requireCandidate('nộp hồ sơ ứng tuyển')) return;
    const reason = applicationBlockedReason(job);
    if (reason) {
      showInfo(reason);
      return;
    }
    setShowApplyForm(true);
    setTimeout(() => scrollToRef(applyRef), 60);
  };

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job || !selectedResumeId || applying) return;
    const reason = applicationBlockedReason(job);
    if (reason) {
      showInfo(reason);
      setShowApplyForm(false);
      return;
    }
    setApplying(true);
    try {
      await applyJobApi({
        job_id: job._id,
        resume_id: selectedResumeId,
        cover_letter: coverLetter,
      });
      showSuccess('Nộp hồ sơ ứng tuyển thành công!');
      setShowApplyForm(false);
      await loadJob();
    } catch (err) {
      showError(err, 'Nộp hồ sơ thất bại');
    } finally {
      setApplying(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showSuccess('Đã sao chép liên kết tin tuyển dụng!');
    } catch {
      showInfo(window.location.href);
    }
  };

  const descriptionItems = useMemo(
    () => (job?.description ? splitSentences(job.description) : []),
    [job?.description]
  );

  /* ---------------- Render states ---------------- */
  if (loading && !job) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-slate-500">
        Đang tải chi tiết tin tuyển dụng...
      </div>
    );
  }

  if (!job) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-base font-semibold text-slate-700">Không tìm thấy tin tuyển dụng.</p>
        <Link to="/" className="btn-utt mt-4">
          Quay về trang tìm việc
        </Link>
      </div>
    );
  }

  const blockedReason = applicationBlockedReason(job);
  const isOpen = !blockedReason;
  const statusMeta = JOB_STATUS_BADGE[isOpen || job.status !== 'OPEN' ? job.status : 'CLOSED'];
  const selectedResume = resumes.find((resume) => resume._id === selectedResumeId);
  const salaryText = formatSalaryRange(
    job.salary_range.min,
    job.salary_range.max,
    job.salary_range.currency
  );
  const level = deriveLevel(job.title);
  const remainDays = daysLeft(job.deadline);
  const appliedPct = Math.min(
    100,
    Math.round((job.applied_count / Math.max(1, job.max_applications)) * 100)
  );
  const hiredPct = Math.min(100, Math.round((job.hired_count / Math.max(1, job.hiring_quota)) * 100));
  const remainingSlots = Math.max(0, job.max_applications - job.applied_count);

  const ApplyButton: React.FC<{ className?: string; compact?: boolean }> = ({
    className = '',
    compact,
  }) => (
    <button
      type="button"
      onClick={handleOpenApply}
      disabled={!isOpen}
      className={`inline-flex items-center justify-center gap-2 rounded-lg bg-utt-600 font-bold text-white shadow-sm transition hover:bg-utt-700 disabled:cursor-not-allowed disabled:bg-slate-300 ${
        compact ? 'h-9 px-5 text-sm' : 'h-11 px-6 text-sm'
      } ${className}`}
    >
      <Send className="h-4 w-4" />
      {isOpen ? 'Ứng tuyển ngay' : blockedReason}
    </button>
  );

  const SaveButton: React.FC<{ className?: string }> = ({ className = '' }) => (
    <button
      type="button"
      onClick={handleToggleSave}
      disabled={saving}
      className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border px-4 text-sm font-semibold transition disabled:opacity-60 ${
        isSaved
          ? 'border-utt-600 bg-utt-600 text-white hover:bg-utt-700'
          : 'border-utt-600 bg-white text-utt-600 hover:bg-utt-50'
      } ${className}`}
    >
      <Heart className={`h-4 w-4 ${isSaved ? 'fill-white' : ''}`} />
      {isSaved ? 'Đã lưu' : 'Lưu tin'}
    </button>
  );

  const ShareLinkButton: React.FC<{ className?: string }> = ({ className = '' }) => (
    <button
      type="button"
      onClick={handleCopyLink}
      title="Sao chép liên kết"
      aria-label="Sao chép liên kết tin tuyển dụng"
      className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 transition hover:border-utt-400 hover:bg-utt-50 hover:text-utt-700 xl:hidden ${className}`}
    >
      <Link2 className="h-4 w-4" />
      <span className="hidden sm:inline">Chia sẻ</span>
    </button>
  );

  return (
    <div className="bg-[#F4F5F7] pb-12">
      {/* ===== Sticky tab bar (hiện khi cuộn qua thẻ tiêu đề) ===== */}
      <div
        ref={stickyBarRef}
        aria-hidden={!showStickyBar}
        className={`fixed inset-x-0 top-0 z-50 border-b border-slate-200 bg-white shadow-md transition-[transform,visibility] duration-200 ${
          showStickyBar
            ? 'visible translate-y-0 pointer-events-auto'
            : 'invisible -translate-y-full pointer-events-none'
        }`}
      >
        <div className="mx-auto flex h-[65px] max-w-6xl items-center gap-4 px-4">
          <div className="flex h-full flex-1 items-stretch gap-6 overflow-x-auto">
            {(
              [
                ['detail', 'Chi tiết tin tuyển dụng', detailRef],
                ['related', 'Việc làm liên quan', relatedRef],
              ] as const
            ).map(([key, label, ref]) => (
              <button
                key={key}
                type="button"
                onClick={() => scrollToRef(ref)}
                className={`whitespace-nowrap border-b-[3px] text-sm font-semibold transition ${
                  activeTab === key
                    ? 'border-utt-600 text-utt-600'
                    : 'border-transparent text-slate-600 hover:text-navy-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="hidden min-w-0 max-w-xs truncate text-sm font-semibold text-navy-900 md:block">
            {job.title}
          </div>
          {(!user || user.role === 'CANDIDATE') && <ApplyButton compact className="!rounded-full" />}
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 pt-4">
        {/* ===== Breadcrumb ===== */}
        <nav className="mb-4 flex flex-wrap items-center gap-1 text-sm text-slate-500">
          <Link to="/" className="hover:text-utt-600">
            Trang chủ
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link to="/" className="hover:text-utt-600">
            Việc làm
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link
            to={`/?city=${encodeURIComponent(job.location.city)}`}
            className="hover:text-utt-600"
          >
            Việc làm tại {job.location.city}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="line-clamp-1 font-medium text-navy-900">{job.title}</span>
        </nav>

        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_352px]">
          {/* ===== Floating share bar (desktop) ===== */}
          <div className="absolute -left-14 top-0 hidden h-full xl:block">
            <div className="sticky top-24 flex flex-col gap-2 rounded-full border border-slate-200 bg-white p-1.5 shadow-sm">
              <button
                type="button"
                onClick={handleCopyLink}
                title="Sao chép liên kết"
                aria-label="Sao chép liên kết tin tuyển dụng"
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-utt-50 hover:text-utt-600"
              >
                <Link2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleToggleSave}
                title={isSaved ? 'Bỏ lưu tin' : 'Lưu tin'}
                aria-label={isSaved ? 'Bỏ lưu tin tuyển dụng' : 'Lưu tin tuyển dụng'}
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-utt-50 hover:text-utt-600"
              >
                <Heart className={`h-4 w-4 ${isSaved ? 'fill-utt-600 text-utt-600' : ''}`} />
              </button>
            </div>
          </div>

          {/* ================= LEFT COLUMN ================= */}
          <div className="min-w-0 space-y-6">
            {/* Header card */}
            <div ref={headerRef} className="rounded-xl bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.cls}`}
                >
                  {blockedReason || statusMeta.label}
                </span>
                {job.salary_range.min >= 30_000_000 && (
                  <span className="rounded bg-utt-600 px-2 py-0.5 text-[11px] font-bold uppercase text-white">
                    Lương cao
                  </span>
                )}
              </div>
              <h1 className="mt-2 text-xl font-bold leading-7 text-navy-900 sm:text-2xl sm:leading-8">
                {job.title}
              </h1>

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-lg font-bold text-utt-600">{salaryText}</span>
                <span className="hidden h-4 w-px bg-slate-300 sm:inline-block" />
                <Link
                  to={`/?skill=${encodeURIComponent(job.skills[0] ?? '')}`}
                  className="inline-flex items-center text-sm text-slate-500 hover:text-utt-600"
                >
                  Xem việc làm cùng kỹ năng <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <InfoBadge icon={MapPin} label="Địa điểm" value={job.location.city} />
                <InfoBadge icon={Medal} label="Cấp bậc" value={level} />
                <InfoBadge icon={Clock} label="Hạn ứng tuyển" value={formatDateVi(job.deadline)} />
              </div>

              <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
                <CalendarClock className="h-3.5 w-3.5" />
                {isOpen && remainDays >= 0 ? (
                  <span>
                    Còn <strong className="text-navy-900">{remainDays} ngày</strong> để ứng tuyển ·
                    Đăng {timeAgoVi(job.created_at)}
                  </span>
                ) : (
                  <span>Đăng {timeAgoVi(job.created_at)}</span>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                {user && user.role !== 'CANDIDATE' ? (
                  <>
                    <div className="flex-1 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                      Bạn đang đăng nhập với vai trò <strong>{ROLE_LABELS[user.role]}</strong>. Chức
                      năng Lưu tin và Ứng tuyển chỉ dành cho Ứng viên.
                    </div>
                    <ShareLinkButton />
                  </>
                ) : (
                  <>
                    <ApplyButton className="flex-1" />
                    <SaveButton className="w-[112px]" />
                    <ShareLinkButton />
                  </>
                )}
              </div>
            </div>

            {/* Trust notice */}
            <div className="flex items-center gap-3 rounded-xl bg-white px-5 py-3.5 text-sm text-slate-600 shadow-sm">
              <ShieldCheck className="h-6 w-6 shrink-0 text-utt-600" />
              <span>
                Vui lòng kiểm tra thông tin doanh nghiệp và địa điểm làm việc trước khi nộp hồ sơ.
              </span>
            </div>

            {/* Main detail card */}
            <div ref={detailRef} className="space-y-7 rounded-xl bg-white p-6 shadow-sm">
              {/* Tổng quan */}
              <section>
                <SectionTitle
                  right={
                    <Link
                      to={`/?skill=${encodeURIComponent(job.skills[0] ?? '')}`}
                      className="hidden items-center gap-1 text-sm font-semibold text-utt-600 hover:underline sm:inline-flex"
                    >
                      Tìm việc tương tự <ChevronRight className="h-4 w-4" />
                    </Link>
                  }
                >
                  Tổng quan
                </SectionTitle>
                <dl className="space-y-3 text-sm">
                  {[
                    ['Kỹ năng:', job.skills],
                    ['Hình thức:', [WORK_MODE_LABELS[job.work_mode]]],
                    ['Khu vực:', [job.location.city]],
                  ].map(([label, chips]) => (
                    <div key={label as string} className="flex flex-wrap items-start gap-2">
                      <dt className="w-24 shrink-0 pt-1 text-slate-500">{label as string}</dt>
                      <dd className="flex flex-1 flex-wrap gap-2">
                        {(chips as string[]).map((c) => (
                          <span
                            key={c}
                            className="rounded-full bg-slate-100 px-3 py-1 text-[13px] text-navy-900"
                          >
                            {c}
                          </span>
                        ))}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              <hr className="border-slate-200" />

              {/* Mô tả công việc */}
              <section>
                <SectionTitle>Mô tả công việc</SectionTitle>
                {descriptionItems.length > 0 ? (
                  <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700 marker:text-utt-600">
                    {descriptionItems.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-500">Chưa có mô tả chi tiết.</p>
                )}
              </section>

              {/* Yêu cầu ứng viên */}
              <section>
                <SectionTitle>Yêu cầu ứng viên</SectionTitle>
                <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700 marker:text-utt-600">
                  <li>
                    Phù hợp cấp bậc <strong>{level}</strong>.
                  </li>
                  <li>
                    Có kiến thức và kinh nghiệm thực tế với:{' '}
                    <strong>{job.skills.join(', ')}</strong>.
                  </li>
                  <li>
                    Có thể làm việc theo hình thức{' '}
                    <strong>{WORK_MODE_LABELS[job.work_mode].toLowerCase()}</strong> tại{' '}
                    {job.location.city}.
                  </li>
                </ul>
                <div className="mt-4 space-y-3 rounded-lg border border-slate-200 p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                      <Lightbulb className="h-4 w-4" />
                    </span>
                    <div className="text-sm">
                      <div className="font-semibold text-navy-900">Kỹ năng cần có</div>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        {job.skills.map((s) => (
                          <Link
                            key={s}
                            to={`/?skill=${encodeURIComponent(s)}`}
                            className="rounded-full border border-utt-200 bg-utt-50 px-3 py-0.5 text-xs font-semibold text-utt-700 hover:bg-utt-100"
                          >
                            {s}
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Tình hình tuyển dụng */}
              <section>
                <SectionTitle>Tình hình tuyển dụng</SectionTitle>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 p-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-1.5 font-medium text-slate-600">
                        <Users className="h-4 w-4" /> Hồ sơ đã nhận
                      </span>
                      <span className="font-bold text-navy-900">
                        {job.applied_count} / {job.max_applications}
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${appliedPct >= 100 ? 'bg-rose-500' : 'bg-utt-600'}`}
                        style={{ width: `${appliedPct}%` }}
                      />
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      {remainingSlots > 0
                        ? `Còn ${remainingSlots} suất nhận hồ sơ.`
                        : 'Đã nhận đủ số lượng hồ sơ.'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-1.5 font-medium text-slate-600">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Đã tuyển
                      </span>
                      <span className="font-bold text-emerald-700">
                        {job.hired_count} / {job.hiring_quota}
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${hiredPct}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      Tin sẽ tự động đóng khi tuyển đủ chỉ tiêu.
                    </p>
                  </div>
                </div>
              </section>

              {/* Địa điểm */}
              <section>
                <SectionTitle>Địa điểm làm việc</SectionTitle>
                <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700 marker:text-utt-600">
                  <li>
                    {job.location.city}
                    {job.location.address ? `: ${job.location.address}` : ''}
                  </li>
                </ul>
              </section>

              {/* Cách thức ứng tuyển */}
              <section>
                <SectionTitle>Cách thức ứng tuyển</SectionTitle>
                <p className="text-sm text-slate-700">
                  Ứng viên nộp hồ sơ trực tuyến bằng cách bấm <strong>Ứng tuyển ngay</strong> dưới đây và
                  chọn phiên bản CV phù hợp.
                </p>
                {!(user && user.role !== 'CANDIDATE') && (
                  <div className="mt-4 flex flex-wrap gap-3">
                    <ApplyButton />
                    <SaveButton />
                  </div>
                )}
                <p className="mt-3 text-sm text-slate-500">
                  Hạn ứng tuyển: <strong className="text-navy-900">{formatDateVi(job.deadline)}</strong>
                </p>

                {/* Inline Apply panel */}
                {showApplyForm && isOpen && user?.role === 'CANDIDATE' && (
                  <div
                    ref={applyRef}
                    className="mt-5 rounded-xl border border-utt-200 bg-utt-50/50 p-5"
                  >
                    <h3 className="flex items-center gap-2 text-base font-bold text-navy-900">
                      <Send className="h-4 w-4 text-utt-600" />
                      Ứng tuyển: {job.title}
                    </h3>
                    {loadingResumes ? (
                      <p role="status" className="text-sm text-slate-600">Đang tải CV...</p>
                    ) : resumeLoadFailed ? (
                      <p role="alert" className="text-sm text-rose-700">
                        Không thể tải danh sách CV. Vui lòng tải lại trang.
                      </p>
                    ) : resumes.length === 0 ? (
                      <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                        Bạn chưa có hồ sơ CV nào. Hãy tạo ít nhất 1 CV trước khi ứng tuyển.
                        <div className="mt-2">
                          <Link to="/candidate/resumes" className="btn-utt text-xs">
                            <FileText className="h-3.5 w-3.5" />
                            Tạo CV ngay
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleApplySubmit} className="mt-4 space-y-4">
                        <div>
                          <label
                            htmlFor="apply-resume-select"
                            className="mb-1 block text-xs font-semibold text-slate-700"
                          >
                            Chọn CV để ứng tuyển
                          </label>
                          <select
                            id="apply-resume-select"
                            value={selectedResumeId}
                            onChange={(e) => setSelectedResumeId(e.target.value)}
                            className="input-base"
                            required
                          >
                            {resumes.map((r) => (
                              <option key={r._id} value={r._id}>
                                {r.title} {r.is_default ? '(Mặc định)' : ''} — {r.skills.slice(0, 3).join(', ')}
                              </option>
                            ))}
                          </select>
                        </div>
                        {selectedResume && (
                          <details className="rounded-lg border border-utt-200 bg-white p-3">
                            <summary className="cursor-pointer text-sm font-semibold text-utt-700">
                              Xem trước CV đã chọn
                            </summary>
                            <div className="mt-2"><ResumePreview resume={selectedResume} /></div>
                          </details>
                        )}
                        <div>
                          <label
                            htmlFor="apply-cover-letter"
                            className="mb-1 block text-xs font-semibold text-slate-700"
                          >
                            Thư giới thiệu
                          </label>
                          <textarea
                            id="apply-cover-letter"
                            rows={4}
                            maxLength={3000}
                            placeholder="Giới thiệu ngắn gọn lý do bạn phù hợp với vị trí này"
                            value={coverLetter}
                            onChange={(e) => setCoverLetter(e.target.value)}
                            className="input-base"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button type="submit" disabled={applying || !selectedResume} className="btn-utt">
                            <Send className="h-4 w-4" />
                            {applying ? 'Đang gửi hồ sơ...' : 'Nộp hồ sơ ứng tuyển'}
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

                <div className="mt-5 flex gap-2.5 rounded-lg bg-slate-100 p-3.5 text-sm text-slate-600">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                  <p>
                    <strong className="text-navy-900">Lưu ý an toàn:</strong> JobUTT không thu bất kỳ khoản
                    phí nào từ ứng viên. Nếu tin tuyển dụng có dấu hiệu yêu cầu đặt cọc hoặc chuyển tiền,
                    hãy dừng giao dịch và phản ánh với Ban quản trị.
                  </p>
                </div>
              </section>
            </div>

            {/* Việc làm liên quan */}
            <div ref={relatedRef} className="rounded-xl bg-white p-6 shadow-sm">
              <SectionTitle>Việc làm liên quan</SectionTitle>
              {related.length === 0 ? (
                <p className="text-sm text-slate-500">Chưa có việc làm liên quan.</p>
              ) : (
                <div className="space-y-3">
                  {related.map((r, idx) => (
                    <Link
                      key={r._id}
                      to={`/jobs/${r._id}`}
                      className={`group flex gap-4 rounded-xl border p-4 transition hover:shadow-md ${
                        idx < 2
                          ? 'border-utt-200 bg-utt-50/60 hover:border-utt-300'
                          : 'border-slate-200 bg-white hover:border-utt-200'
                      }`}
                    >
                      <CompanyLogo
                        companyId={r.company_snapshot.company_id}
                        name={r.company_snapshot.name}
                        logoUrl={r.company_snapshot.logo_url}
                        size="lg"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="line-clamp-2 text-[15px] font-bold text-navy-900 group-hover:text-utt-600">
                              {r.title}
                            </div>
                            <div className="mt-0.5 truncate text-xs uppercase text-slate-500">
                              {r.company_snapshot.name}
                            </div>
                          </div>
                          <div className="hidden shrink-0 text-sm font-bold text-utt-600 sm:block">
                            {formatSalaryRange(r.salary_range.min, r.salary_range.max, r.salary_range.currency)}
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1.5">
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-navy-900">
                              {r.location.city}
                            </span>
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-navy-900">
                              {WORK_MODE_LABELS[r.work_mode]}
                            </span>
                            <span className="rounded bg-utt-50 px-2 py-0.5 text-xs font-semibold text-utt-700 sm:hidden">
                              {formatSalaryRange(r.salary_range.min, r.salary_range.max, r.salary_range.currency)}
                            </span>
                          </div>
                          <span className="text-xs text-slate-400">Đăng {timeAgoVi(r.created_at)}</span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ================= RIGHT SIDEBAR ================= */}
          <aside className="space-y-6">
            {/* Company card */}
            <div className="rounded-xl bg-white p-5 shadow-sm">
              <div className="flex items-center gap-4">
                <CompanyLogo
                  companyId={job.company_snapshot.company_id}
                  name={job.company_snapshot.name}
                  logoUrl={job.company_snapshot.logo_url}
                  size="lg"
                  className="!h-20 !w-20"
                />
                <div className="min-w-0">
                  <div className="line-clamp-3 text-sm font-bold uppercase leading-5 text-navy-900">
                    {job.company_snapshot.name}
                  </div>
                  {company?.verified_status === 'VERIFIED' && (
                    <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <BadgeCheck className="h-3.5 w-3.5" /> Đã xác thực
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-4 space-y-2.5 text-sm">
                <div className="flex gap-2">
                  <Users className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <span className="text-slate-500">Quy mô:</span>
                  <span className="font-medium text-navy-900">
                    {company?.size ? `${company.size} nhân viên` : '—'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <span className="shrink-0 text-slate-500">Địa điểm:</span>
                  <span className="font-medium text-navy-900">
                    {company?.address || job.company_snapshot.city}
                  </span>
                </div>
                {company?.description && (
                  <div className="flex gap-2">
                    <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <span className="line-clamp-3 text-slate-600">{company.description}</span>
                  </div>
                )}
              </div>
              <Link
                to={`/?q=${encodeURIComponent(job.company_snapshot.name)}`}
                className="mt-4 flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-utt-600 text-sm font-semibold text-utt-600 transition hover:bg-utt-50"
              >
                Xem việc làm của công ty <ExternalLink className="h-4 w-4" />
              </Link>
            </div>

            {/* Thông tin chung */}
            <div className="rounded-xl bg-white p-5 shadow-sm">
              <h3 className="mb-4 text-lg font-bold text-navy-900">Thông tin chung</h3>
              <div className="space-y-4">
                <InfoBadge icon={Medal} tone="slate" label="Cấp bậc" value={level} />
                <InfoBadge icon={DollarSign} tone="slate" label="Mức lương" value={salaryText} />
                <InfoBadge icon={Users} tone="slate" label="Số lượng tuyển" value={`${job.hiring_quota} người`} />
                <InfoBadge
                  icon={Briefcase}
                  tone="slate"
                  label="Hình thức làm việc"
                  value={WORK_MODE_LABELS[job.work_mode]}
                />
                <InfoBadge icon={CalendarClock} tone="slate" label="Ngày đăng tin" value={formatDateVi(job.created_at)} />
                <InfoBadge icon={Hash} tone="slate" label="Mã tin" value={job._id.slice(-8).toUpperCase()} />
              </div>
            </div>

            {/* Chip groups */}
            <div className="space-y-5 rounded-xl bg-white p-5 shadow-sm">
              <div>
                <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Kỹ năng liên quan
                </h4>
                <div className="flex flex-wrap gap-2">
                  {job.skills.map((s) => (
                    <Link
                      key={s}
                      to={`/?skill=${encodeURIComponent(s)}`}
                      className="rounded-full border border-slate-200 px-3 py-1 text-xs text-navy-900 transition hover:border-utt-300 hover:text-utt-600"
                    >
                      Việc làm {s}
                    </Link>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Tìm việc theo khu vực
                </h4>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/?city=${encodeURIComponent(job.location.city)}`}
                    className="rounded-full border border-slate-200 px-3 py-1 text-xs text-navy-900 transition hover:border-utt-300 hover:text-utt-600"
                  >
                    Việc làm tại {job.location.city}
                  </Link>
                  {job.skills[0] && (
                    <Link
                      to={`/?city=${encodeURIComponent(job.location.city)}&skill=${encodeURIComponent(job.skills[0])}`}
                      className="rounded-full border border-slate-200 px-3 py-1 text-xs text-navy-900 transition hover:border-utt-300 hover:text-utt-600"
                    >
                      Việc làm {job.skills[0]} tại {job.location.city}
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
