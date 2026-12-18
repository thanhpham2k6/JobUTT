import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  Building2,
  Clock,
  DollarSign,
  Filter,
  MapPin,
  RotateCcw,
  Search,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { searchJobsApi, SearchJobsParams } from '../api/services';
import { PaginationBar } from '../components/PaginationBar';
import { useToast } from '../context/ToastContext';
import { JobFacetSearchData, JobWorkMode, PaginationMeta } from '../types/api';
import { formatDateVi, formatSalaryRange, WORK_MODE_LABELS } from '../utils/format';

const QUICK_QUERIES = [
  'kỹ sư devops',
  'ky su devops',
  'blockchain',
  'flutter',
  'Lập trình viên Backend',
  'elasticsearch',
];

const SALARY_BUCKET_RANGES: Record<string, { min?: number; max?: number }> = {
  '0': { min: 0, max: 14_999_999 },
  '15000000': { min: 15_000_000, max: 29_999_999 },
  '30000000': { min: 30_000_000, max: 49_999_999 },
  '50000000+': { min: 50_000_000 },
};

export const HomeSearchPage: React.FC = () => {
  const { showError } = useToast();

  const [queryInput, setQueryInput] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [city, setCity] = useState<string>('');
  const [workMode, setWorkMode] = useState<JobWorkMode | ''>('');
  const [skill, setSkill] = useState<string>('');
  const [salaryBucket, setSalaryBucket] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  const [loading, setLoading] = useState<boolean>(true);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [facetData, setFacetData] = useState<JobFacetSearchData | null>(null);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 12,
    total: 0,
    total_pages: 1,
  });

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
      const res = await searchJobsApi(params);
      setFacetData(res.data);
      setPagination(res.pagination);
      setElapsedMs(res.elapsedMs);
    } catch (err) {
      showError(err, 'Lỗi tìm kiếm $facet');
    } finally {
      setLoading(false);
    }
  }, [appliedQ, city, workMode, skill, salaryBucket, page, showError]);

  useEffect(() => {
    void fetchSearch();
  }, [fetchSearch]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
  };

  const hasFilters = Boolean(appliedQ || city || workMode || skill || salaryBucket);

  return (
    <div>
      {/* Hero Banner */}
      <section className="bg-gradient-to-r from-navy-900 via-navy-800 to-navy-700 text-white">
        <div className="mx-auto max-w-7xl px-4 py-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-tealbrand-600/20 px-3 py-1 text-xs font-semibold text-tealbrand-100 ring-1 ring-tealbrand-500/40">
                <Sparkles className="h-3.5 w-3.5" />
                MongoDB Aggregation $facet · Text + Compound ESR + Multikey Index
              </div>
              <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Tìm kiếm Việc làm Tiếng Việt &amp; Lọc Đa tiêu chí Thời gian thực
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                Tìm kiếm có dấu &amp; không dấu trên tập dữ liệu 40,000 tin tuyển dụng (tổng 191,001
                bản ghi trên Replica Set <code className="font-mono text-tealbrand-100">rs0</code>).
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs backdrop-blur-sm">
              <Zap className="h-4 w-4 text-amber-300" />
              <div>
                <div className="text-slate-300">Tốc độ truy vấn $facet</div>
                <div className="font-mono text-base font-bold text-white">
                  {loading ? '...' : `${elapsedMs} ms`}
                </div>
              </div>
            </div>
          </div>

          <form onSubmit={handleSearchSubmit} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="Nhập từ khóa tiếng Việt có dấu hoặc không dấu (vd: kỹ sư devops, ky su devops, blockchain...)"
                className="w-full rounded-xl border-0 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 shadow-md placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-tealbrand-500"
              />
            </div>
            <button type="submit" className="btn-teal px-6 py-3 text-sm">
              <Search className="h-4 w-4" />
              Tìm kiếm
            </button>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-medium text-white hover:bg-white/20"
              >
                <RotateCcw className="h-4 w-4" />
                Xóa lọc
              </button>
            )}
          </form>

          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-300">Thử nhanh (có/không dấu):</span>
            {QUICK_QUERIES.map((kw) => (
              <button
                key={kw}
                type="button"
                onClick={() => {
                  setQueryInput(kw);
                  setAppliedQ(kw);
                  setPage(1);
                }}
                className="rounded-full bg-white/10 px-2.5 py-0.5 text-slate-100 transition hover:bg-tealbrand-600"
              >
                {kw}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Content: Sidebar $facet + Job Grid */}
      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Sidebar Faceted Search (4 nhánh $facet) */}
          <aside className="space-y-4 lg:col-span-3">
            <div className="card p-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-1.5 text-sm font-bold text-navy-900">
                  <Filter className="h-4 w-4 text-tealbrand-600" />
                  Bộ lọc Faceted Search
                </div>
                <span className="rounded bg-tealbrand-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-tealbrand-700">
                  $facet
                </span>
              </div>

              {/* Facet 1: by_city */}
              <div className="mt-4">
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-tealbrand-600" />
                  Thành phố (by_city)
                </h3>
                <div className="space-y-1">
                  {(facetData?.by_city ?? []).map((item) => {
                    const active = city === item.city;
                    return (
                      <button
                        key={item.city}
                        type="button"
                        onClick={() => {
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
                            active ? 'bg-tealbrand-600 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.count.toLocaleString('vi-VN')}
                        </span>
                      </button>
                    );
                  })}
                  {!loading && (facetData?.by_city.length ?? 0) === 0 && (
                    <p className="text-xs text-slate-400">Không có dữ liệu</p>
                  )}
                </div>
              </div>

              {/* Facet 2: by_work_mode */}
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <Briefcase className="h-3.5 w-3.5 text-tealbrand-600" />
                  Hình thức (by_work_mode)
                </h3>
                <div className="space-y-1">
                  {(facetData?.by_work_mode ?? []).map((item) => {
                    const active = workMode === item.work_mode;
                    return (
                      <button
                        key={item.work_mode}
                        type="button"
                        onClick={() => {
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
                            active ? 'bg-tealbrand-600 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.count.toLocaleString('vi-VN')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Facet 3: by_salary_bucket */}
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <DollarSign className="h-3.5 w-3.5 text-tealbrand-600" />
                  Khoảng lương (by_salary_bucket)
                </h3>
                <div className="space-y-1">
                  {(facetData?.by_salary_bucket ?? []).map((item) => {
                    const key = String(item.bucket);
                    const active = salaryBucket === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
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
                            active ? 'bg-tealbrand-600 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.count.toLocaleString('vi-VN')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Facet 4: by_skills */}
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Kỹ năng nổi bật (by_skills)
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {(facetData?.by_skills ?? []).map((item) => {
                    const active = skill === item.skill;
                    return (
                      <button
                        key={item.skill}
                        type="button"
                        onClick={() => {
                          setSkill(active ? '' : item.skill);
                          setPage(1);
                        }}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                          active
                            ? 'border-tealbrand-600 bg-tealbrand-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-tealbrand-500'
                        }`}
                      >
                        <span>{item.skill}</span>
                        <span className={active ? 'text-tealbrand-100' : 'text-slate-400'}>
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
          <div className="lg:col-span-9">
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
                    <span className="rounded bg-tealbrand-50 px-1.5 py-0.5 font-semibold text-tealbrand-700">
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
                      {workMode}
                    </span>
                  )}
                  {skill && (
                    <span className="rounded-full bg-tealbrand-50 px-2.5 py-0.5 font-medium text-tealbrand-700">
                      Kỹ năng: {skill}
                    </span>
                  )}
                  {salaryBucket && (
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-medium text-amber-800">
                      Mức lương đã chọn
                    </span>
                  )}
                </div>
              )}
            </div>

            {loading ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="card h-48 animate-pulse bg-slate-100 p-5" />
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
              <div className="grid gap-4 sm:grid-cols-2">
                {(facetData?.results.items ?? []).map((job) => {
                  const appPct = Math.min(
                    100,
                    Math.round((job.applied_count / Math.max(1, job.max_applications)) * 100)
                  );
                  return (
                    <Link
                      key={job._id}
                      to={`/jobs/${job._id}`}
                      className="card group flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-tealbrand-500 hover:shadow-md"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="line-clamp-2 text-base font-bold text-navy-900 group-hover:text-tealbrand-700">
                            {job.title}
                          </h2>
                          <span className="shrink-0 rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-semibold text-navy-700">
                            {job.work_mode}
                          </span>
                        </div>

                        <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-slate-600">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-tealbrand-600" />
                          <span className="truncate">{job.company_snapshot.name}</span>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1 font-semibold text-tealbrand-700">
                            <DollarSign className="h-3.5 w-3.5" />
                            {formatSalaryRange(
                              job.salary_range.min,
                              job.salary_range.max,
                              job.salary_range.currency
                            )}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            {job.location.city}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            Hạn: {formatDateVi(job.deadline)}
                          </span>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {job.skills.slice(0, 5).map((s) => (
                            <span
                              key={s}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                            >
                              {s}
                            </span>
                          ))}
                          {job.skills.length > 5 && (
                            <span className="text-[11px] text-slate-400">
                              +{job.skills.length - 5}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 border-t border-slate-100 pt-3">
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            Hồ sơ: <strong>{job.applied_count}</strong>/{job.max_applications}
                          </span>
                          <span>
                            Đã tuyển: <strong className="text-emerald-700">{job.hired_count}</strong>
                            /{job.hiring_quota}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-tealbrand-600"
                            style={{ width: `${appPct}%` }}
                          />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}

            <PaginationBar pagination={pagination} onPageChange={(p) => setPage(p)} />
          </div>
        </div>
      </div>
    </div>
  );
};
