import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  Cloud,
  Code2,
  Cpu,
  Database,
  DollarSign,
  Filter,
  Flame,
  GitBranch,
  Globe,
  Heart,
  Layers,
  MapPin,
  RotateCcw,
  Search,
  Server,
  Terminal,
  Zap,
} from 'lucide-react';
import {
  listSavedJobsApi,
  saveJobApi,
  searchJobsApi,
  SearchJobsParams,
  unsaveJobApi,
} from '../api/services';
import { CompanyLogo } from '../components/CompanyLogo';
import { PaginationBar } from '../components/PaginationBar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { JobFacetSearchData, JobWorkMode, PaginationMeta } from '../types/api';
import { formatSalaryRange, WORK_MODE_LABELS } from '../utils/format';

const QUICK_QUERIES = [
  'Kỹ sư DevOps',
  'Lập trình viên Backend',
  'Frontend React',
  'Flutter',
  'Blockchain',
  'Data Engineer',
];

const SALARY_BUCKET_RANGES: Record<string, { min?: number; max?: number; label: string }> = {
  '0': { min: 0, max: 14_999_999, label: '< 15 triệu' },
  '15000000': { min: 15_000_000, max: 29_999_999, label: '15 - 30 triệu' },
  '30000000': { min: 30_000_000, max: 49_999_999, label: '30 - 50 triệu' },
  '50000000+': { min: 50_000_000, label: '>= 50 triệu' },
  '30000000+': { min: 30_000_000, label: '>= 30 triệu (Lương cao)' },
};

const WORK_MODE_ORDER: JobWorkMode[] = ['ONSITE', 'HYBRID', 'REMOTE'];
const SALARY_BUCKET_ORDER = ['0', '15000000', '30000000', '50000000+'] as const;

function getSkillIcon(skillName: string) {
  const s = skillName.toLowerCase();
  if (/(sql|mongo|postgres|mysql|redis|oracle|database|data)/.test(s)) return Database;
  if (/(aws|azure|gcp|cloud|kubernetes|k8s)/.test(s)) return Cloud;
  if (/(docker|linux|devops|ci\/cd|nginx|server)/.test(s)) return Server;
  if (/(git|github|gitlab)/.test(s)) return GitBranch;
  if (/(react|vue|angular|html|css|next|web|frontend)/.test(s)) return Globe;
  if (/(python|java|typescript|javascript|node|go|c\+\+|c#|php|flutter|kotlin|swift|rust)/.test(s))
    return Code2;
  if (/(ai|ml|machine|deep|nlp|blockchain|iot)/.test(s)) return Cpu;
  if (/(bash|shell|cli|qa|test)/.test(s)) return Terminal;
  return Layers;
}

function normalizeSalaryParam(raw: string | null): string {
  if (!raw) return '';
  return raw.endsWith(' ') ? `${raw.trim()}+` : raw.trim();
}

export const HomeSearchPage: React.FC = () => {
  const { user } = useAuth();
  const { showSuccess, showError, showInfo } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const jobListRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const lastSearchStringRef = useRef<string>(searchParams.toString());

  const initialSalary = normalizeSalaryParam(searchParams.get('salary'));
  const initialWorkMode = (searchParams.get('work_mode') as JobWorkMode | null) || '';

  const initialQ = searchParams.get('q') || '';
  const initialCity = searchParams.get('city') || '';
  const initialSkill = searchParams.get('skill') || '';

  const [queryInput, setQueryInput] = useState(initialQ);
  const [appliedQ, setAppliedQ] = useState(initialQ);
  const [city, setCity] = useState<string>(initialCity);
  const [workMode, setWorkMode] = useState<JobWorkMode | ''>(initialWorkMode);
  const [skill, setSkill] = useState<string>(initialSkill);
  const [salaryBucket, setSalaryBucket] = useState<string>(initialSalary);
  const [page, setPage] = useState<number>(1);

  const [loading, setLoading] = useState<boolean>(true);
  const [facetData, setFacetData] = useState<JobFacetSearchData | null>(null);
  const [cityOptions, setCityOptions] = useState<Array<{ city: string; count: number }>>([]);
  const [workModeOptions, setWorkModeOptions] = useState<
    Array<{ work_mode: JobWorkMode; count: number }>
  >([]);
  const [salaryOptions, setSalaryOptions] = useState<
    Array<{ bucket: string; label: string; count: number }>
  >([]);
  const [featuredSkills, setFeaturedSkills] = useState<Array<{ skill: string; count: number }>>([]);
  const [savedJobIds, setSavedJobIds] = useState<Set<string>>(new Set());
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 12,
    total: 0,
    total_pages: 1,
  });

  const clearUrlSearchParamsIfAny = useCallback(() => {
    if (searchParams.toString()) {
      lastSearchStringRef.current = '';
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const fetchSearch = useCallback(async () => {
    setLoading(true);
    try {
      const range = salaryBucket ? SALARY_BUCKET_RANGES[salaryBucket] : undefined;
      const params: SearchJobsParams = {
        q: appliedQ || undefined,
        city: city || undefined,
        work_mode: workMode || undefined,
        skill: skill || undefined,
        salary_min: range?.min,
        salary_max: range?.max,
        status: 'OPEN',
        page,
        limit: 12,
      };
      const [res, cityRes, workModeRes, salaryRes] = await Promise.all([
        searchJobsApi(params),
        city ? searchJobsApi({ ...params, city: undefined, page: 1, limit: 1 }) : Promise.resolve(null),
        workMode
          ? searchJobsApi({ ...params, work_mode: undefined, page: 1, limit: 1 })
          : Promise.resolve(null),
        salaryBucket
          ? searchJobsApi({
              ...params,
              salary_min: undefined,
              salary_max: undefined,
              page: 1,
              limit: 1,
            })
          : Promise.resolve(null),
      ]);

      setFacetData(res.data);
      setPagination(res.pagination);

      // Disjunctive city facet: giữ các thành phố anh em hiển thị để chuyển trực tiếp 1 cú nhấp
      const rawCities = (cityRes ?? res).data.by_city;
      if (city && !rawCities.some((item) => item.city === city)) {
        setCityOptions([...rawCities, { city, count: 0 }]);
      } else {
        setCityOptions(rawCities);
      }

      // Disjunctive work mode facet theo thứ tự chuẩn
      const rawWorkModes = (workModeRes ?? res).data.by_work_mode;
      const workModeMap = new Map(rawWorkModes.map((item) => [item.work_mode, item.count]));
      setWorkModeOptions(
        WORK_MODE_ORDER.map((mode) => ({
          work_mode: mode,
          count: workModeMap.get(mode) ?? 0,
        }))
      );

      // Disjunctive salary facet theo thứ tự chuẩn
      const rawSalaries = (salaryRes ?? res).data.by_salary_bucket;
      const salaryMap = new Map(rawSalaries.map((item) => [String(item.bucket), item.count]));
      setSalaryOptions(
        SALARY_BUCKET_ORDER.map((bucket) => ({
          bucket,
          label: SALARY_BUCKET_RANGES[bucket].label,
          count: salaryMap.get(bucket) ?? 0,
        }))
      );

      if (
        !appliedQ &&
        !city &&
        !workMode &&
        !skill &&
        !salaryBucket &&
        res.data.by_skills.length > 0
      ) {
        setFeaturedSkills(res.data.by_skills.slice(0, 8));
      }
    } catch (err) {
      showError(err, 'Không thể tải danh sách việc làm');
    } finally {
      setLoading(false);
    }
  }, [appliedQ, city, workMode, skill, salaryBucket, page, showError]);

  useEffect(() => {
    void fetchSearch();
  }, [fetchSearch]);

  // Đồng bộ khi URL query thay đổi (từ Navbar, Footer hoặc điều hướng liên kết chéo)
  useEffect(() => {
    const currentStr = searchParams.toString();
    if (currentStr === lastSearchStringRef.current) return;
    lastSearchStringRef.current = currentStr;

    const paramSalary = normalizeSalaryParam(searchParams.get('salary'));
    const paramWorkMode = (searchParams.get('work_mode') as JobWorkMode | null) || '';
    const paramQ = searchParams.get('q') || '';
    const paramCity = searchParams.get('city') || '';
    const paramSkill = searchParams.get('skill') || '';

    setQueryInput(paramQ);
    setAppliedQ(paramQ);
    setCity(paramCity);
    setSkill(paramSkill);
    setSalaryBucket(paramSalary);
    setWorkMode(paramWorkMode);
    setPage(1);

    if (paramSalary || paramWorkMode || paramQ || paramCity || paramSkill) {
      jobListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    }
  }, [searchParams]);

  // Khi bấm "Việc làm" hoặc logo JobUTT ngay trên trang chủ: làm mới bộ lọc, cuộn lên và focus ô tìm kiếm
  useEffect(() => {
    const resetAt = (location.state as { resetAt?: number } | null)?.resetAt;
    if (!resetAt) return;
    lastSearchStringRef.current = '';
    setQueryInput('');
    setAppliedQ('');
    setCity('');
    setWorkMode('');
    setSkill('');
    setSalaryBucket('');
    setPage(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => searchInputRef.current?.focus(), 120);
  }, [location.state]);

  useEffect(() => {
    if (user?.role !== 'CANDIDATE') {
      setSavedJobIds(new Set());
      return;
    }
    let cancelled = false;
    listSavedJobsApi({ page: 1, limit: 100 })
      .then((res) => {
        if (cancelled) return;
        const ids = new Set<string>();
        for (const item of res.items) {
          const jid = typeof item.job_id === 'string' ? item.job_id : item.job_id?._id;
          if (jid) ids.add(jid);
        }
        setSavedJobIds(ids);
      })
      .catch(() => {
        // Không làm gián đoạn trải nghiệm tìm kiếm nếu tải danh sách tin đã lưu thất bại
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleToggleSave = async (e: React.MouseEvent, jobId: string) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      showInfo('Vui lòng đăng nhập tài khoản Ứng viên để lưu tin tuyển dụng.');
      navigate('/login');
      return;
    }
    if (user.role !== 'CANDIDATE') {
      showInfo('Chỉ tài khoản Ứng viên mới có thể lưu tin tuyển dụng.');
      return;
    }
    if (savingIds.has(jobId)) return;

    const alreadySaved = savedJobIds.has(jobId);
    setSavingIds((prev) => new Set(prev).add(jobId));
    try {
      if (alreadySaved) {
        await unsaveJobApi(jobId);
        setSavedJobIds((prev) => {
          const next = new Set(prev);
          next.delete(jobId);
          return next;
        });
        showInfo('Đã bỏ lưu tin tuyển dụng.');
      } else {
        await saveJobApi(jobId);
        setSavedJobIds((prev) => new Set(prev).add(jobId));
        showSuccess('Đã lưu tin tuyển dụng vào danh sách của bạn!');
      }
    } catch (err) {
      showError(err);
    } finally {
      setSavingIds((prev) => {
        const next = new Set(prev);
        next.delete(jobId);
        return next;
      });
    }
  };

  const handleSelectFeaturedSkill = (selectedSkill: string) => {
    clearUrlSearchParamsIfAny();
    setSkill((prev) => (prev === selectedSkill ? '' : selectedSkill));
    setPage(1);
    jobListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    clearUrlSearchParamsIfAny();
    setPage(1);
    setAppliedQ(queryInput.trim());
  };

  const resetFilters = () => {
    setQueryInput('');
    setAppliedQ('');
    setCity('');
    setWorkMode('');
    setSkill('');
    setSalaryBucket('');
    setPage(1);
    clearUrlSearchParamsIfAny();
  };

  const hasFilters = Boolean(appliedQ || city || workMode || skill || salaryBucket);
  const highSalaryCount =
    (salaryOptions.find((item) => item.bucket === '30000000')?.count ?? 0) +
    (salaryOptions.find((item) => item.bucket === '50000000+')?.count ?? 0);

  return (
    <div>
      {/* Hero Banner with subtle Vietnamese Dong Son Bronze Drum watermark */}
      <section className="relative overflow-hidden bg-gradient-to-r from-utt-700 via-utt-600 to-utt-500 text-white">
        {/* Left Dong Son drum watermark */}
        <img
          src="/patterns/trong-dong.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -left-28 top-1/2 h-[420px] w-[420px] -translate-y-1/2 select-none opacity-[0.12] sm:-left-20 sm:h-[480px] sm:w-[480px]"
        />
        {/* Right Dong Son drum watermark */}
        <img
          src="/patterns/trong-dong.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-1/2 h-[480px] w-[480px] -translate-y-1/2 select-none opacity-[0.16] sm:-right-16 sm:h-[580px] sm:w-[580px]"
        />
        {/* Subtle center-top ambient drum halo for wide monitors */}
        <img
          src="/patterns/trong-dong.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 hidden h-[680px] w-[680px] -translate-x-1/2 -translate-y-1/2 select-none opacity-[0.06] xl:block"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-8">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Tìm kiếm việc làm phù hợp với bạn
            </h1>
            <p className="mt-1.5 text-sm text-orange-50/95">
              Khám phá hàng chục nghìn cơ hội nghề nghiệp mới nhất từ các doanh nghiệp uy tín trên
              toàn quốc.
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                aria-label="Tìm kiếm vị trí công việc, kỹ năng hoặc tên công ty"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="Nhập vị trí công việc, kỹ năng hoặc tên công ty (vd: Kỹ sư DevOps, Backend, Flutter...)"
                className="w-full rounded-xl border-0 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 shadow-md placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-800/40"
              />
            </div>
            <button type="submit" className="btn-primary px-6 py-3 text-sm shadow-md">
              <Search className="h-4 w-4" />
              Tìm kiếm
            </button>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-4 py-3 text-sm font-medium text-white hover:bg-white/25"
              >
                <RotateCcw className="h-4 w-4" />
                Xóa lọc
              </button>
            )}
          </form>

          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-orange-100">Từ khóa phổ biến:</span>
            {QUICK_QUERIES.map((kw) => (
              <button
                key={kw}
                type="button"
                onClick={() => {
                  setQueryInput(kw);
                  setAppliedQ(kw);
                  setPage(1);
                }}
                className="rounded-full bg-white/15 px-2.5 py-0.5 text-white transition hover:bg-navy-800"
              >
                {kw}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Content: Sidebar Filters + Job Grid with subtle modern high-speed rail & bridge watermark */}
      <div className="relative overflow-hidden">
        <img
          src="/patterns/modern-transport-bridge.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[860px] w-full select-none object-cover object-center opacity-[0.22]"
        />
        <div className="relative z-10 mx-auto max-w-7xl px-4 py-6">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Sidebar Filters */}
          <aside className="space-y-4 lg:col-span-3">
            <div className="card p-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-1.5 text-sm font-bold text-navy-900">
                  <Filter className="h-4 w-4 text-utt-600" />
                  Bộ lọc tìm kiếm
                </div>
              </div>

              {/* Filter 1: City */}
              <div className="mt-4">
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-utt-600" />
                  Thành phố
                </h3>
                <div className="space-y-1">
                  {cityOptions.map((item) => {
                    const active = city === item.city;
                    return (
                      <button
                        key={item.city}
                        type="button"
                        onClick={() => {
                          clearUrlSearchParamsIfAny();
                          setCity(active ? '' : item.city);
                          setPage(1);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                          active
                            ? 'bg-navy-800 font-semibold text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="truncate">{item.city}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                            active ? 'bg-utt-600 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.count.toLocaleString('vi-VN')}
                        </span>
                      </button>
                    );
                  })}
                  {!loading && cityOptions.length === 0 && (
                    <p className="text-xs text-slate-400">Không có dữ liệu</p>
                  )}
                </div>
              </div>

              {/* Filter 2: Work Mode */}
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <Briefcase className="h-3.5 w-3.5 text-utt-600" />
                  Hình thức làm việc
                </h3>
                <div className="space-y-1">
                  {workModeOptions.map((item) => {
                    const active = workMode === item.work_mode;
                    return (
                      <button
                        key={item.work_mode}
                        type="button"
                        onClick={() => {
                          clearUrlSearchParamsIfAny();
                          setWorkMode(active ? '' : item.work_mode);
                          setPage(1);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                          active
                            ? 'bg-navy-800 font-semibold text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span>{WORK_MODE_LABELS[item.work_mode] ?? item.work_mode}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                            active ? 'bg-utt-600 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.count.toLocaleString('vi-VN')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Filter 3: Salary Range */}
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <DollarSign className="h-3.5 w-3.5 text-utt-600" />
                  Mức lương
                </h3>
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      clearUrlSearchParamsIfAny();
                      setSalaryBucket(salaryBucket === '30000000+' ? '' : '30000000+');
                      setPage(1);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                      salaryBucket === '30000000+'
                        ? 'bg-navy-800 font-semibold text-white'
                        : 'bg-utt-50/60 font-medium text-utt-800 hover:bg-utt-100/70'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Flame
                        className={`h-3 w-3 ${
                          salaryBucket === '30000000+' ? 'text-utt-300' : 'text-utt-600'
                        }`}
                      />
                      &gt;= 30 triệu (Lương cao)
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                        salaryBucket === '30000000+'
                          ? 'bg-utt-600 text-white'
                          : 'bg-white text-utt-700'
                      }`}
                    >
                      {highSalaryCount.toLocaleString('vi-VN')}
                    </span>
                  </button>
                  {salaryOptions.map((item) => {
                    const key = item.bucket;
                    const active = salaryBucket === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          clearUrlSearchParamsIfAny();
                          setSalaryBucket(active ? '' : key);
                          setPage(1);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                          active
                            ? 'bg-navy-800 font-semibold text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span>{item.label}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                            active ? 'bg-utt-600 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.count.toLocaleString('vi-VN')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Filter 4: Top Skills */}
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Kỹ năng nổi bật
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {(facetData?.by_skills ?? []).map((item) => {
                    const active = skill === item.skill;
                    return (
                      <button
                        key={item.skill}
                        type="button"
                        onClick={() => {
                          clearUrlSearchParamsIfAny();
                          setSkill(active ? '' : item.skill);
                          setPage(1);
                        }}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                          active
                            ? 'border-utt-600 bg-utt-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-utt-500'
                        }`}
                      >
                        <span>{item.skill}</span>
                        <span className={active ? 'text-utt-100' : 'text-slate-400'}>
                          ({item.count.toLocaleString('vi-VN')})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </aside>

          {/* Job List */}
          <div ref={jobListRef} className="scroll-mt-24 lg:col-span-9">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm text-slate-700">
                Tìm thấy{' '}
                <strong className="text-navy-900">
                  {(facetData?.results.total ?? 0).toLocaleString('vi-VN')}
                </strong>{' '}
                tin tuyển dụng đang mở
                {appliedQ && (
                  <>
                    {' '}
                    cho từ khóa{' '}
                    <span className="rounded bg-utt-50 px-1.5 py-0.5 font-semibold text-utt-700">
                      "{appliedQ}"
                    </span>
                  </>
                )}
              </div>

              {hasFilters && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {city && (
                    <span className="rounded-full bg-navy-50 px-2.5 py-0.5 font-medium text-navy-800">
                      TP: {city}
                    </span>
                  )}
                  {workMode && (
                    <span className="rounded-full bg-navy-50 px-2.5 py-0.5 font-medium text-navy-800">
                      {WORK_MODE_LABELS[workMode] ?? workMode}
                    </span>
                  )}
                  {skill && (
                    <span className="rounded-full bg-utt-50 px-2.5 py-0.5 font-medium text-utt-700">
                      Kỹ năng: {skill}
                    </span>
                  )}
                  {salaryBucket && (
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-medium text-amber-800">
                      Lương: {SALARY_BUCKET_RANGES[salaryBucket]?.label ?? 'Đã chọn'}
                    </span>
                  )}
                </div>
              )}
            </div>

            {loading ? (
              <div className="grid gap-3.5 sm:grid-cols-2">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="card h-36 animate-pulse bg-slate-100 p-4" />
                ))}
              </div>
            ) : (facetData?.results.items.length ?? 0) === 0 ? (
              <div className="card p-10 text-center">
                <p className="text-base font-semibold text-slate-700">
                  Không tìm thấy tin tuyển dụng phù hợp
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Thử đổi từ khóa tiếng Việt hoặc bỏ bớt bộ lọc ở thanh bên trái.
                </p>
                <button type="button" onClick={resetFilters} className="btn-primary mt-4">
                  Đặt lại bộ lọc
                </button>
              </div>
            ) : (
              <div className="grid gap-3.5 sm:grid-cols-2">
                {(facetData?.results.items ?? []).map((job) => {
                  const isHighSalary =
                    job.salary_range.max >= 35_000_000 || job.salary_range.min >= 30_000_000;
                  const isNearFull =
                    job.max_applications > 0 &&
                    job.applied_count / job.max_applications >= 0.85 &&
                    job.applied_count < job.max_applications;
                  const isNew =
                    Date.now() - new Date(job.created_at).getTime() <= 7 * 24 * 60 * 60 * 1000;
                  const isSaved = savedJobIds.has(job._id);
                  const isSaving = savingIds.has(job._id);
                  const canSave = !user || user.role === 'CANDIDATE';

                  return (
                    <Link
                      key={job._id}
                      to={`/jobs/${job._id}`}
                      className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:border-utt-500 hover:bg-utt-50/35 hover:shadow-md"
                    >
                      <div className="flex items-start gap-3.5">
                        {/* Square Company Logo Box */}
                        <CompanyLogo
                          companyId={job.company_snapshot.company_id}
                          name={job.company_snapshot.name}
                          logoUrl={job.company_snapshot.logo_url}
                          size="md"
                        />

                        {/* Title, Status Badges & Company Name */}
                        <div className="min-w-0 flex-1">
                          {(isHighSalary || isNew || isNearFull) && (
                            <div className="mb-1 flex flex-wrap items-center gap-1">
                              {isHighSalary && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-utt-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                                  <Flame className="h-2.5 w-2.5" />
                                  Lương cao
                                </span>
                              )}
                              {!isHighSalary && isNew && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-sky-700 ring-1 ring-inset ring-sky-200">
                                  <Zap className="h-2.5 w-2.5" />
                                  Tin mới
                                </span>
                              )}
                              {isNearFull && (
                                <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 ring-1 ring-inset ring-amber-200">
                                  Sắp đủ
                                </span>
                              )}
                            </div>
                          )}

                          <h2 className="line-clamp-2 text-[15px] font-bold leading-snug text-navy-900 transition group-hover:text-utt-600">
                            {job.title}
                          </h2>
                          <p className="mt-1 truncate text-xs font-medium uppercase tracking-wide text-slate-500">
                            {job.company_snapshot.name}
                          </p>
                        </div>
                      </div>

                      {/* Bottom Metadata Pills + Quick Save Heart */}
                      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center rounded-md bg-utt-50 px-2.5 py-1 text-xs font-bold text-utt-700">
                            {formatSalaryRange(
                              job.salary_range.min,
                              job.salary_range.max,
                              job.salary_range.currency
                            )}
                          </span>
                          <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                            {job.location.city}
                          </span>
                          <span className="inline-flex items-center rounded-md bg-navy-50 px-2.5 py-1 text-xs font-medium text-navy-700">
                            {WORK_MODE_LABELS[job.work_mode] ?? job.work_mode}
                          </span>
                        </div>

                        {canSave && (
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={(e) => handleToggleSave(e, job._id)}
                            title={isSaved ? 'Bỏ lưu tin' : 'Lưu tin tuyển dụng'}
                            aria-label={isSaved ? 'Bỏ lưu tin' : 'Lưu tin tuyển dụng'}
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
                              isSaved
                                ? 'border-utt-600 bg-utt-600 text-white shadow-sm hover:bg-utt-700'
                                : 'border-utt-200 bg-white text-utt-600 hover:border-utt-600 hover:bg-utt-50'
                            } disabled:opacity-50`}
                          >
                            <Heart className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                          </button>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}

            <PaginationBar
              pagination={pagination}
              onPageChange={(p) => {
                setPage(p);
                jobListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            />
          </div>
        </div>
        </div>
      </div>

      {/* Featured Skills Grid (4 columns — TopCV inspired) */}
      {(featuredSkills.length > 0 || (facetData?.by_skills.length ?? 0) > 0) && (
        <section className="mt-4 border-t border-slate-200 bg-white py-10">
          <div className="mx-auto max-w-7xl px-4">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-utt-600 sm:text-2xl">
                  Kỹ năng nổi bật đang tuyển dụng
                </h2>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  Chọn nhanh kỹ năng bạn quan tâm để khám phá các vị trí phù hợp nhất
                </p>
              </div>
              {skill && (
                <button
                  type="button"
                  onClick={() => {
                    setSkill('');
                    setPage(1);
                  }}
                  className="btn-secondary !px-3 !py-1.5 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Xem tất cả kỹ năng
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {(featuredSkills.length > 0
                ? featuredSkills
                : (facetData?.by_skills ?? []).slice(0, 8)
              ).map((item) => {
                const Icon = getSkillIcon(item.skill);
                const active = skill === item.skill;
                return (
                  <button
                    key={item.skill}
                    type="button"
                    onClick={() => handleSelectFeaturedSkill(item.skill)}
                    className={`group flex flex-col items-center rounded-2xl border px-4 py-6 text-center transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md ${
                      active
                        ? 'border-utt-600 bg-utt-50/70 ring-2 ring-utt-500/20'
                        : 'border-slate-200/80 bg-[#F8F9FA] hover:border-utt-400 hover:bg-white'
                    }`}
                  >
                    <div
                      className={`mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm transition ${
                        active
                          ? 'bg-utt-600 text-white'
                          : 'bg-white text-navy-800 ring-1 ring-slate-200/80 group-hover:bg-utt-50 group-hover:text-utt-600 group-hover:ring-utt-200'
                      }`}
                    >
                      <Icon className="h-7 w-7" />
                    </div>
                    <div className="text-sm font-bold text-navy-900 group-hover:text-utt-700">
                      {item.skill}
                    </div>
                    <div className="mt-1 text-xs font-semibold text-utt-600">
                      {item.count.toLocaleString('vi-VN')} việc làm
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
