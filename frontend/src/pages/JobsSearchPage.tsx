import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Search,
  Users,
  Zap,
} from 'lucide-react';
import { jobsApi, savedJobsApi } from '../api/endpoints';
import { extractApiError } from '../api/client';
import { CustomSelect } from '../components/CustomSelect';
import { JobCard } from '../components/JobCard';
import { ApplyModal } from '../components/ApplyModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Job, JobSearchFacetData, PaginationMeta, WorkMode } from '../types/api';
import {
  SALARY_BUCKETS,
  formatDateVn,
  formatSalaryVnd,
  generateJobCoverSvg,
} from '../utils/visuals';

export function JobsSearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [qInput, setQInput] = useState(searchParams.get('q') || '');
  const [debouncedQ, setDebouncedQ] = useState(searchParams.get('q') || '');
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [workMode, setWorkMode] = useState<WorkMode | ''>(
    (searchParams.get('work_mode') as WorkMode) || ''
  );
  const [skill, setSkill] = useState(searchParams.get('skill') || '');
  const [salaryBucket, setSalaryBucket] = useState(searchParams.get('salary') || '');
  const [page, setPage] = useState(Number(searchParams.get('page') || 1));

  const [facetData, setFacetData] = useState<JobSearchFacetData | null>(null);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [queryMs, setQueryMs] = useState<number | null>(null);
  const [applyingJob, setApplyingJob] = useState<Job | null>(null);

  // Debounce search input 350ms for smooth querying on 40K+ jobs
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQ(qInput.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [qInput]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const t0 = performance.now();

    const bucketObj = SALARY_BUCKETS.find((b) => b.id === salaryBucket);
    const params: {
      q?: string;
      city?: string;
      work_mode?: WorkMode;
      skill?: string;
      salary_min?: number;
      salary_max?: number;
      page: number;
      limit: number;
    } = { page, limit: 12 };

    if (debouncedQ) params.q = debouncedQ;
    if (city) params.city = city;
    if (workMode) params.work_mode = workMode;
    if (skill) params.skill = skill;
    if (bucketObj?.min !== undefined) params.salary_min = bucketObj.min;
    if (bucketObj?.max !== undefined) params.salary_max = bucketObj.max;

    jobsApi
      .search(params)
      .then((res) => {
        if (!active) return;
        setQueryMs(Math.round(performance.now() - t0));
        setFacetData(res.data);
        setPagination(res.pagination);
        const items = res.data.results.items || [];
        const preSelectedId = searchParams.get('selected');
        if (preSelectedId) {
          const found = items.find((j) => j._id === preSelectedId);
          setSelectedJob(found || items[0] || null);
        } else {
          setSelectedJob((prev) =>
            prev && items.some((j) => j._id === prev._id) ? prev : items[0] || null
          );
        }
      })
      .catch((err) => {
        if (!active) return;
        showToast('Lỗi tìm kiếm việc làm', extractApiError(err).message, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedQ, city, workMode, skill, salaryBucket, page, searchParams, showToast]);

  useEffect(() => {
    if (user?.role !== 'CANDIDATE') return;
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

  const handleToggleSave = async (job: Job) => {
    if (!user) {
      navigate('/auth');
      return;
    }
    if (user.role !== 'CANDIDATE') {
      showToast('Chỉ dành cho Ứng viên', 'Đăng nhập bằng tài khoản CANDIDATE để lưu tin.', 'info');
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
        showToast('Đã lưu tin tuyển dụng', job.title, 'success');
      }
    } catch (err) {
      showToast('Lỗi lưu tin', extractApiError(err).message, 'error');
    }
  };

  const resetAll = () => {
    setQInput('');
    setDebouncedQ('');
    setCity('');
    setWorkMode('');
    setSkill('');
    setSalaryBucket('');
    setPage(1);
    setSearchParams({});
  };

  const items = facetData?.results.items || [];
  const total = facetData?.results.total || 0;
  const byCity = facetData?.by_city || [];
  const byWorkMode = facetData?.by_work_mode || [];
  const bySkills = facetData?.by_skills || [];

  const cityOptions = [
    { value: '', icon: '📍', label: 'Tất cả địa điểm', badge: total },
    ...byCity.map((c) => ({ value: c.city, icon: '•', label: c.city, badge: c.count })),
  ];

  const hasFilters = Boolean(debouncedQ || city || workMode || skill || salaryBucket);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Top Faceted Search Bar */}
      <section className="utt-card rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          <div className="md:col-span-6 relative">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--s-orange-text)' }}
            />
            <input
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
              placeholder="Tìm vị trí, công ty, kỹ năng tiếng Việt không dấu..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl utt-surface text-sm focus:outline-none"
            />
          </div>

          <div className="md:col-span-4 utt-surface rounded-xl">
            <CustomSelect
              value={city}
              onChange={(v) => {
                setCity(v);
                setPage(1);
              }}
              options={cityOptions}
              icon="📍"
              placeholder="Tất cả địa điểm"
            />
          </div>

          <div className="md:col-span-2 flex items-center justify-end gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={resetAll}
                className="w-full py-2.5 rounded-xl box-utt-orange text-xs font-semibold cursor-pointer"
                style={{ color: 'var(--s-orange-text)' }}
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        </div>

        {/* Work Mode + Salary Bucket Facet Row */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t utt-divider text-xs">
          <span className="utt-subtle font-medium">Hình thức:</span>
          {(['REMOTE', 'HYBRID', 'ONSITE'] as WorkMode[]).map((m) => {
            const cnt = byWorkMode.find((x) => x.work_mode === m)?.count ?? 0;
            return (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setWorkMode((prev) => (prev === m ? '' : m));
                  setPage(1);
                }}
                className={`utt-pill px-3 py-1 rounded-full cursor-pointer ${
                  workMode === m ? 'active' : ''
                }`}
              >
                {m} <span className="opacity-75">({cnt})</span>
              </button>
            );
          })}

          <span className="utt-subtle font-medium ml-2">Mức lương:</span>
          {SALARY_BUCKETS.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                setSalaryBucket((prev) => (prev === b.id ? '' : b.id));
                setPage(1);
              }}
              className={`utt-pill px-3 py-1 rounded-full cursor-pointer ${
                salaryBucket === b.id ? 'active' : ''
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>

        {/* Top Skills Facet Row */}
        {bySkills.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="utt-subtle font-medium mr-1">Kỹ năng ($facet):</span>
            {bySkills.slice(0, 12).map((sk) => (
              <button
                key={sk.skill}
                type="button"
                onClick={() => {
                  setSkill((prev) => (prev === sk.skill ? '' : sk.skill));
                  setPage(1);
                }}
                className={`utt-pill px-2.5 py-0.5 rounded-full cursor-pointer ${
                  skill === sk.skill ? 'active' : ''
                }`}
              >
                {sk.skill} ({sk.count})
              </button>
            ))}
            <span className="ml-auto utt-subtle hidden sm:inline">
              ⚡ <strong>{total.toLocaleString('vi-VN')}</strong> kết quả
              {queryMs !== null && (
                <span style={{ color: 'var(--s-ok-text)' }}> · {queryMs}ms</span>
              )}
            </span>
          </div>
        )}
      </section>

      {/* LinkedIn-Style Split Master-Detail View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left List */}
        <div className="lg:col-span-5 utt-card rounded-2xl overflow-hidden divide-y utt-divider">
          <div className="px-4 py-3 utt-surface flex items-center justify-between text-xs utt-subtle">
            <span>
              Hiển thị <strong style={{ color: 'var(--s-fg)' }}>{items.length}</strong> /{' '}
              {total.toLocaleString('vi-VN')} việc làm
            </span>
            <span>Trang {pagination?.page || 1} / {pagination?.total_pages || 1}</span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs utt-subtle">Đang truy vấn $facet...</div>
          ) : items.length === 0 ? (
            <div className="p-10 text-center text-xs utt-muted space-y-2">
              <div>Không tìm thấy việc làm phù hợp bộ lọc.</div>
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="px-4 py-1.5 rounded-full btn-utt-orange font-semibold cursor-pointer"
                >
                  Đặt lại bộ lọc
                </button>
              )}
            </div>
          ) : (
            items.map((job) => (
              <JobCard
                key={job._id}
                job={job}
                compact
                active={selectedJob?._id === job._id}
                saved={savedIds.has(job._id)}
                onToggleSave={handleToggleSave}
                onSelect={setSelectedJob}
              />
            ))
          )}

          {/* Pagination */}
          {pagination && pagination.total_pages > 1 && (
            <div className="px-4 py-3 flex items-center justify-between text-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-full utt-surface flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Trước
              </button>
              <span className="utt-subtle">
                Trang {pagination.page} / {pagination.total_pages}
              </span>
              <button
                type="button"
                disabled={page >= pagination.total_pages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-full utt-surface flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                Sau <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Right Sticky Detail Pane */}
        <div className="lg:col-span-7 lg:sticky lg:top-20 utt-card rounded-3xl overflow-hidden">
          {selectedJob ? (
            <>
              <div className="aspect-[12/4.5] w-full overflow-hidden">
                <img
                  src={generateJobCoverSvg(selectedJob)}
                  alt={selectedJob.title}
                  onError={(e) => {
                    e.currentTarget.src = generateJobCoverSvg(selectedJob, true);
                  }}
                  className="w-full h-full object-cover block"
                />
              </div>

              <div className="p-6 space-y-5">
                <div className="space-y-3 border-b utt-divider pb-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs utt-muted">
                    <strong style={{ color: 'var(--s-fg)' }}>
                      {selectedJob.company_snapshot?.name}
                    </strong>
                    <span className="badge-ok px-2 py-0.2 rounded-full inline-flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3 h-3" /> VERIFIED
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Hạn nộp: {formatDateVn(selectedJob.deadline)}
                    </span>
                  </div>

                  <h1 className="text-xl font-bold leading-snug">{selectedJob.title}</h1>

                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="badge-orange px-3 py-1 rounded-full font-bold">
                      💰 {formatSalaryVnd(selectedJob.salary_range.min, selectedJob.salary_range.max)}
                    </span>
                    <span className="px-3 py-1 rounded-full utt-surface inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {selectedJob.location.city}
                      {selectedJob.location.address ? ` — ${selectedJob.location.address}` : ''}
                    </span>
                    <span className="badge-blue px-3 py-1 rounded-full font-semibold">
                      {selectedJob.work_mode}
                    </span>
                    <span className="utt-subtle inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> Đã tuyển {selectedJob.hired_count}/
                      {selectedJob.hiring_quota} · {selectedJob.applied_count} đơn
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!user) {
                          navigate('/auth');
                          return;
                        }
                        if (user.role !== 'CANDIDATE') {
                          showToast(
                            'Chỉ ứng viên mới nộp đơn',
                            'Hãy đăng nhập tài khoản CANDIDATE để nộp CV.',
                            'info'
                          );
                          return;
                        }
                        setApplyingJob(selectedJob);
                      }}
                      className="px-6 py-2.5 rounded-full btn-utt-orange text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5" /> Ứng tuyển ngay
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleSave(selectedJob)}
                      className="px-4 py-2.5 rounded-full utt-surface text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Bookmark
                        className="w-3.5 h-3.5"
                        fill={savedIds.has(selectedJob._id) ? 'currentColor' : 'none'}
                      />
                      {savedIds.has(selectedJob._id) ? 'Đã lưu tin' : 'Lưu tin'}
                    </button>
                  </div>
                </div>

                <div className="space-y-4 text-sm">
                  <div className="space-y-1.5">
                    <h2 className="font-bold text-sm">Mô tả công việc</h2>
                    <p className="utt-muted prose-reading whitespace-pre-line">
                      {selectedJob.description || 'Chưa có mô tả chi tiết cho tin tuyển dụng này.'}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <h2 className="font-bold text-sm">Kỹ năng yêu cầu</h2>
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      {selectedJob.skills.map((sk) => (
                        <button
                          key={sk}
                          type="button"
                          onClick={() => setSkill(sk)}
                          className="badge-blue px-3 py-1 rounded-full font-medium cursor-pointer"
                        >
                          {sk}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="p-10 text-center text-xs utt-subtle">
              Chọn một tin tuyển dụng ở cột trái để xem chi tiết.
            </div>
          )}
        </div>
      </div>

      <ApplyModal job={applyingJob} onClose={() => setApplyingJob(null)} />
    </div>
  );
}
