import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Flame, Search, Sparkles } from 'lucide-react';
import { analyticsApi, jobsApi, savedJobsApi } from '../api/endpoints';
import { extractApiError } from '../api/client';
import { CustomSelect } from '../components/CustomSelect';
import { JobCard } from '../components/JobCard';
import { ApplyModal } from '../components/ApplyModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { HotSkillItem, Job, WorkMode } from '../types/api';
import { JOB_CATEGORIES, getInitials } from '../utils/visuals';

export function HomePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [q, setQ] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [city, setCity] = useState('');
  const [quickFilterBy, setQuickFilterBy] = useState<'city' | 'mode'>('city');
  const [quickPill, setQuickPill] = useState('');

  const [jobs, setJobs] = useState<Job[]>([]);
  const [totalJobs, setTotalJobs] = useState(0);
  const [cities, setCities] = useState<{ city: string; count: number }[]>([]);
  const [hotSkills, setHotSkills] = useState<HotSkillItem[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [applyingJob, setApplyingJob] = useState<Job | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const searchParams: {
      limit: number;
      city?: string;
      work_mode?: WorkMode;
    } = { limit: 6 };

    if (quickPill && quickFilterBy === 'city') searchParams.city = quickPill;
    if (quickPill && quickFilterBy === 'mode') searchParams.work_mode = quickPill as WorkMode;

    Promise.all([
      jobsApi.search(searchParams),
      analyticsApi.hotSkills({ limit: 8 }).catch(() => [] as HotSkillItem[]),
    ])
      .then(([searchRes, skillsRes]) => {
        if (!active) return;
        setJobs(searchRes.data.results.items || []);
        setTotalJobs(searchRes.data.results.total || 0);
        if (!quickPill) {
          setCities(searchRes.data.by_city || []);
        }
        setHotSkills(skillsRes || []);
      })
      .catch((err) => {
        if (!active) return;
        const e = extractApiError(err);
        showToast('Không tải được danh sách việc làm', e.message, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [quickFilterBy, quickPill, showToast]);

  useEffect(() => {
    if (user?.role !== 'CANDIDATE') {
      setSavedIds(new Set());
      return;
    }
    savedJobsApi
      .list({ limit: 50 })
      .then((res) => {
        const ids = (res.data || []).map((s) =>
          typeof s.job_id === 'string' ? s.job_id : s.job_id._id
        );
        setSavedIds(new Set(ids));
      })
      .catch(() => {});
  }, [user]);

  const handleHeroSearch = () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (city) params.set('city', city);
    if (categoryId) {
      const cat = JOB_CATEGORIES.find((c) => c.id === categoryId);
      if (cat && !q.trim()) params.set('skill', cat.queryHint);
    }
    navigate(`/jobs?${params.toString()}`);
  };

  const handleToggleSave = async (job: Job) => {
    if (!user) {
      navigate('/auth');
      return;
    }
    if (user.role !== 'CANDIDATE') {
      showToast('Chỉ dành cho Ứng viên', 'Tài khoản HR/Admin không sử dụng tính năng lưu tin.', 'info');
      return;
    }
    try {
      if (savedIds.has(job._id)) {
        await savedJobsApi.unsave(job._id);
        setSavedIds((prev) => {
          const next = new Set(prev);
          next.delete(job._id);
          return next;
        });
        showToast('Đã bỏ lưu tin', job.title, 'info');
      } else {
        await savedJobsApi.save(job._id);
        setSavedIds((prev) => new Set(prev).add(job._id));
        showToast('Đã lưu việc làm', job.title, 'success');
      }
    } catch (err) {
      showToast('Lỗi cập nhật tin đã lưu', extractApiError(err).message, 'error');
    }
  };

  const catOptions = [
    { value: '', icon: '📂', label: 'Tất cả ngành nghề' },
    ...JOB_CATEGORIES.map((c) => ({ value: c.id, icon: c.icon, label: c.name })),
  ];

  const cityList = cities.length > 0 ? cities.map((c) => c.city) : ['Hà Nội', 'TP.HCM', 'Đà Nẵng'];
  const cityOptions = [
    { value: '', icon: '📍', label: 'Tất cả địa điểm' },
    ...cityList.map((c) => ({
      value: c,
      icon: '•',
      label: c,
      badge: cities.find((x) => x.city === c)?.count,
    })),
  ];

  const quickPills =
    quickFilterBy === 'city' ? cityList.slice(0, 6) : ['REMOTE', 'HYBRID', 'ONSITE'];

  return (
    <div className="pb-12">
      {/* HERO SECTION (UTT NAVY + SOFT PEACH ORANGE) */}
      <section className="utt-hero py-8 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="space-y-1.5">
              <span className="badge-orange text-xs px-3 py-1 rounded-full font-semibold inline-block">
                🎓 Cổng Tuyển dụng Công nghệ · {totalJobs.toLocaleString('vi-VN')} việc làm đang mở
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold leading-tight">
                Tìm việc <span style={{ color: 'var(--s-blue-text)' }}>chính xác hơn</span>, kết nối
                HR <span style={{ color: 'var(--s-orange-text)' }}>nhanh hơn</span>
              </h1>
              <p className="text-sm utt-muted">
                Tìm kiếm tiếng Việt không dấu &amp; lọc đa chiều MongoDB <code>$facet</code> · Quy
                trình 6 bước ACID Transaction.
              </p>
            </div>

            {/* Unified Soft Pill 3-Slot Search Bar */}
            <div className="utt-card rounded-2xl lg:rounded-full p-2 flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
              <div className="flex-1 flex items-center gap-2.5 px-3">
                <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--s-orange-text)' }} />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleHeroSearch();
                  }}
                  placeholder="Nhập vị trí, kỹ năng không dấu (vd: lap trinh vien, node...)"
                  className="w-full py-2 bg-transparent text-sm focus:outline-none"
                />
              </div>

              <div className="hidden lg:block h-7 w-px" style={{ background: 'var(--s-border)' }} />

              <div className="lg:w-52">
                <CustomSelect
                  value={categoryId}
                  onChange={setCategoryId}
                  options={catOptions}
                  icon="📂"
                  placeholder="Ngành nghề"
                />
              </div>

              <div className="hidden lg:block h-7 w-px" style={{ background: 'var(--s-border)' }} />

              <div className="lg:w-44">
                <CustomSelect
                  value={city}
                  onChange={setCity}
                  options={cityOptions}
                  icon="📍"
                  placeholder="Địa điểm"
                />
              </div>

              <button
                type="button"
                onClick={handleHeroSearch}
                className="px-6 py-2.5 rounded-xl lg:rounded-full btn-utt-orange text-[13px] font-semibold cursor-pointer shrink-0"
              >
                Tìm việc
              </button>
            </div>

            {/* Hot Keywords Powered by Read-only View v_hot_skills_stats */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="utt-subtle font-medium">Kỹ năng hot:</span>
              {hotSkills.length > 0
                ? hotSkills.slice(0, 6).map((sk) => (
                    <button
                      key={sk.skill}
                      type="button"
                      onClick={() => navigate(`/jobs?skill=${encodeURIComponent(sk.display_name)}`)}
                      className="utt-pill px-3 py-1 rounded-full cursor-pointer"
                    >
                      📈 {sk.display_name} ({sk.job_count})
                    </button>
                  ))
                : ['Node.js', 'MongoDB', 'React', 'TypeScript', 'Docker'].map((sk) => (
                    <button
                      key={sk}
                      type="button"
                      onClick={() => navigate(`/jobs?skill=${encodeURIComponent(sk)}`)}
                      className="utt-pill px-3 py-1 rounded-full cursor-pointer"
                    >
                      📈 {sk}
                    </button>
                  ))}
            </div>
          </div>

          {/* Right Hero Card: Login / Personal Quick Card */}
          <div className="lg:col-span-4">
            <div
              className="utt-card rounded-3xl p-5 space-y-3.5"
              style={{ borderColor: 'var(--s-orange-border)' }}
            >
              {!user ? (
                <>
                  <div className="space-y-1">
                    <h2 className="font-bold text-base leading-snug">
                      Đăng nhập để xem ngay việc làm phù hợp hơn!
                    </h2>
                    <p className="text-xs utt-muted leading-relaxed">
                      Tạo CV đa phiên bản, lưu tin tuyển dụng, nhận lịch phỏng vấn và theo dõi
                      trạng thái đơn ứng tuyển trực tiếp.
                    </p>
                  </div>
                  <div className="space-y-2 pt-1 text-xs">
                    <Link
                      to="/auth"
                      className="block w-full text-center py-2.5 rounded-xl btn-utt-blue font-bold"
                    >
                      Đăng nhập ngay
                    </Link>
                    <Link
                      to="/auth?tab=register"
                      className="block w-full text-center py-2.5 rounded-xl box-utt-orange font-semibold"
                      style={{ color: 'var(--s-orange-text)' }}
                    >
                      Đăng ký tài khoản mới
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full btn-utt-blue font-bold text-sm flex items-center justify-center shrink-0">
                      {getInitials(user.full_name)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{user.full_name}</div>
                      <div className="text-xs utt-muted truncate">{user.email}</div>
                      <span className="badge-orange inline-block mt-0.5 px-2 py-0.2 rounded-full text-[11px] font-semibold">
                        {user.role}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2 pt-1 text-xs">
                    {user.role === 'CANDIDATE' && (
                      <>
                        <Link
                          to="/candidate/applications"
                          className="flex-1 text-center py-2.5 rounded-xl btn-utt-blue font-semibold"
                        >
                          Đơn &amp; Lịch PV
                        </Link>
                        <Link
                          to="/candidate/resumes"
                          className="px-4 py-2.5 rounded-xl box-utt-orange font-semibold"
                          style={{ color: 'var(--s-orange-text)' }}
                        >
                          Kho CV
                        </Link>
                      </>
                    )}
                    {user.role === 'HR' && (
                      <Link
                        to="/hr"
                        className="flex-1 text-center py-2.5 rounded-xl btn-utt-orange font-semibold"
                      >
                        Mở Cổng Nhà Tuyển Dụng →
                      </Link>
                    )}
                    {user.role === 'ADMIN' && (
                      <Link
                        to="/admin"
                        className="flex-1 text-center py-2.5 rounded-xl btn-utt-blue font-semibold"
                      >
                        Mở Bảng Quản trị Admin →
                      </Link>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* MIDDLE: SHARED INDUSTRY TAXONOMY + UTT BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 utt-card rounded-2xl p-4 flex flex-col justify-between text-[13px]">
            <div className="space-y-1">
              {JOB_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigate(`/jobs?skill=${encodeURIComponent(cat.queryHint)}`)}
                  className="w-full px-3 py-2.5 rounded-xl hover:opacity-80 flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 font-medium">
                    <span>{cat.icon}</span>
                    <span>{cat.name}</span>
                  </span>
                  <span className="utt-subtle text-xs">›</span>
                </button>
              ))}
            </div>
            <Link
              to="/jobs"
              className="mt-2 pt-3 border-t utt-divider text-center text-xs font-semibold hover:underline"
              style={{ color: 'var(--s-blue-text)' }}
            >
              Tất cả ngành nghề &amp; Lọc chi tiết →
            </Link>
          </div>

          <div className="lg:col-span-8 banner-utt rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            <div className="max-w-lg space-y-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-[#FDBA74]" />
                Quy trình tuyển dụng 6 bước · MongoDB Replica Set rs0
              </span>
              <h2 className="text-2xl font-bold leading-snug">
                Xác thực Doanh nghiệp → Đăng tin → Lọc $facet → Ứng tuyển → Phỏng vấn → HIRED
              </h2>
              <p className="text-[13px] text-white/85 leading-relaxed">
                Hỗ trợ chống nộp trùng hồ sơ, chống trùng ca phỏng vấn tự động bằng Partial Unique
                Index và thống kê trực tiếp từ 2 Read-only Views.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 pt-5 text-xs">
              <Link
                to="/jobs"
                className="px-5 py-2.5 rounded-full bg-white text-[#0B3A70] font-bold"
              >
                Khám phá việc làm ($facet) →
              </Link>
              <Link
                to={user?.role === 'HR' ? '/hr' : '/auth?tab=register&role=HR'}
                className="px-5 py-2.5 rounded-full bg-white/15 border border-white/30 text-white font-semibold"
              >
                Đăng tin tuyển dụng (HR)
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* URGENT / FEATURED JOBS WITH QUICK FILTER + "XEM THÊM →" */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Flame className="w-5 h-5" style={{ color: 'var(--s-orange-text)' }} />
            <span>Việc làm mới nhất &amp; tuyển gấp</span>
          </h2>
          <Link
            to="/jobs"
            className="text-[13px] font-semibold hover:underline flex items-center gap-1"
            style={{ color: 'var(--s-orange-text)' }}
          >
            <span>Xem thêm &amp; Lọc kỹ ($facet)</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl utt-card">
            <span className="utt-subtle">Lọc theo:</span>
            <select
              value={quickFilterBy}
              onChange={(e) => {
                setQuickFilterBy(e.target.value as 'city' | 'mode');
                setQuickPill('');
              }}
              className="bg-transparent font-semibold cursor-pointer focus:outline-none"
            >
              <option value="city">Địa điểm</option>
              <option value="mode">Hình thức</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => setQuickPill('')}
            className={`utt-pill px-3.5 py-1.5 rounded-full font-medium cursor-pointer ${
              !quickPill ? 'active' : ''
            }`}
          >
            Tất cả
          </button>
          {quickPills.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setQuickPill(p)}
              className={`utt-pill px-3.5 py-1.5 rounded-full font-medium cursor-pointer ${
                quickPill === p ? 'active' : ''
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="utt-card rounded-2xl h-64 animate-pulse" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="utt-card rounded-2xl p-10 text-center space-y-2">
            <div className="font-semibold">Chưa có tin tuyển dụng nào trong cơ sở dữ liệu.</div>
            <p className="text-xs utt-muted">
              Bạn có thể đăng nhập bằng tài khoản HR đã xác thực để đăng tin mới, hoặc chạy{' '}
              <code>npm run seed:scale</code> ở thư mục <code>backend/</code> để nạp dữ liệu mẫu.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {jobs.map((job) => (
              <JobCard
                key={job._id}
                job={job}
                saved={savedIds.has(job._id)}
                onToggleSave={handleToggleSave}
                onSelect={(j) => navigate(`/jobs?selected=${j._id}`)}
              />
            ))}
          </div>
        )}
      </section>

      <ApplyModal job={applyingJob} onClose={() => setApplyingJob(null)} />
    </div>
  );
}
