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
  Users,
} from 'lucide-react';
import { searchJobsApi, SearchJobsParams } from '../api/services';
import { PaginationBar } from '../components/PaginationBar';
import { useToast } from '../context/ToastContext';
import { JobFacetSearchData, JobWorkMode, PaginationMeta } from '../types/api';
import { formatDateVi, formatSalaryRange, WORK_MODE_LABELS } from '../utils/format';

const QUICK_QUERIES = [
  'Kỹ sư DevOps',
  'Lập trình viên Backend',
  'Frontend React',
  'Flutter',
  'Blockchain',
  'Data Engineer',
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
    } catch (err) {
      showError(err, 'Không thể tải danh sách việc làm');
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
      <section className="bg-gradient-to-r from-utt-700 via-utt-600 to-utt-500 text-white">
        <div className="mx-auto max-w-7xl px-4 py-8">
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
                type="text"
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

      {/* Main Content: Sidebar Filters + Job Grid */}
      <div className="mx-auto max-w-7xl px-4 py-6">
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
                            active ? 'bg-utt-600 text-white' : 'bg-slate-100 text-slate-600'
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

              {/* Filter 2: Work Mode */}
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <Briefcase className="h-3.5 w-3.5 text-utt-600" />
                  Hình thức làm việc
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
                      className="card group flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-utt-500 hover:shadow-md"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="line-clamp-2 text-base font-bold text-navy-900 group-hover:text-utt-700">
                            {job.title}
                          </h2>
                          <span className="shrink-0 rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-semibold text-navy-700">
                            {WORK_MODE_LABELS[job.work_mode] ?? job.work_mode}
                          </span>
                        </div>

                        <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-slate-600">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-utt-600" />
                          <span className="truncate">{job.company_snapshot.name}</span>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1 font-semibold text-utt-700">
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
                            className="h-full rounded-full bg-utt-600"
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
