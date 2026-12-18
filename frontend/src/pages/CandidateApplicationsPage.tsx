import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Calendar, CheckCircle2, Clock, Trash2 } from 'lucide-react';
import { applicationsApi, interviewsApi, savedJobsApi } from '../api/endpoints';
import { extractApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { Application, Interview, Job, SavedJob } from '../types/api';
import { STATUS_BADGE_META, formatDateVn, formatSalaryVnd } from '../utils/visuals';

const STEP_LIST = [
  { key: 'APPLIED', label: '1. Đã nộp CV' },
  { key: 'SCREENING', label: '2. Sàng lọc' },
  { key: 'INTERVIEW', label: '3. Hẹn PV' },
  { key: 'OFFER', label: '4. Offer' },
  { key: 'HIRED', label: '5. HIRED' },
];

export function CandidateApplicationsPage() {
  const { showToast } = useToast();
  const [applications, setApplications] = useState<Application[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [appRes, intRes, savedRes] = await Promise.all([
        applicationsApi.list({ limit: 30 }),
        interviewsApi.list({ limit: 30 }),
        savedJobsApi.list({ limit: 30 }),
      ]);
      setApplications(appRes.data || []);
      setInterviews(intRes.data || []);
      setSavedJobs(savedRes.data || []);
    } catch (err) {
      showToast('Không tải được dữ liệu hồ sơ', extractApiError(err).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleUnsave = async (jobId: string) => {
    try {
      await savedJobsApi.unsave(jobId);
      setSavedJobs((prev) =>
        prev.filter((s) => (typeof s.job_id === 'string' ? s.job_id : s.job_id._id) !== jobId)
      );
      showToast('Đã bỏ lưu tin', undefined, 'info');
    } catch (err) {
      showToast('Lỗi bỏ lưu', extractApiError(err).message, 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div>
        <h1 className="text-xl font-bold">📨 Đơn ứng tuyển · Lịch phỏng vấn &amp; Việc đã lưu</h1>
        <p className="text-xs utt-muted mt-0.5">
          Theo dõi trực tiếp vòng đời hồ sơ (<code>status_history[]</code>) và thư mời phỏng vấn từ HR
        </p>
      </div>

      {loading ? (
        <div className="utt-card rounded-2xl p-10 text-center text-xs utt-subtle">
          Đang tải đơn ứng tuyển &amp; lịch hẹn...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 8 cols: Applications & Interview Invites */}
          <div className="lg:col-span-8 space-y-4">
            {applications.length === 0 ? (
              <div className="utt-card rounded-2xl p-8 text-center space-y-3 text-xs">
                <div className="font-semibold text-sm">Bạn chưa nộp đơn ứng tuyển nào.</div>
                <Link
                  to="/jobs"
                  className="inline-block px-5 py-2.5 rounded-full btn-utt-orange font-semibold"
                >
                  Tìm việc làm ngay →
                </Link>
              </div>
            ) : (
              applications.map((app) => {
                const jobObj = typeof app.job_id === 'object' ? (app.job_id as Job) : null;
                const meta = STATUS_BADGE_META[app.status] || STATUS_BADGE_META.APPLIED;
                const appInterviews = interviews.filter((iv) => {
                  const aid =
                    typeof iv.application_id === 'string'
                      ? iv.application_id
                      : iv.application_id?._id;
                  return aid === app._id;
                });

                return (
                  <div key={app._id} className="utt-card rounded-2xl p-5 space-y-4 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="font-bold text-base">
                          {jobObj?.title || `Tin tuyển dụng #${String(app.job_id).slice(-6)}`}
                        </h2>
                        <div className="utt-muted mt-0.5">
                          {jobObj?.company_snapshot?.name || 'Doanh nghiệp'} · Nộp ngày{' '}
                          {formatDateVn(app.created_at)}
                        </div>
                      </div>
                      <span className={`${meta.badgeClass} px-3 py-1 rounded-full font-bold`}>
                        {meta.label}
                      </span>
                    </div>

                    {/* 5-Stage Progress Bar */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {STEP_LIST.map((s, idx) => (
                        <div
                          key={s.key}
                          className={`p-2 rounded-xl text-center ${
                            meta.step >= 0 && idx <= meta.step
                              ? idx === meta.step
                                ? 'btn-utt-blue font-semibold'
                                : 'box-utt-blue font-medium'
                              : 'utt-surface utt-subtle'
                          }`}
                        >
                          {s.label}
                        </div>
                      ))}
                    </div>

                    {/* Interview Invitation Cards */}
                    {appInterviews.map((iv) => (
                      <div key={iv._id} className="box-utt-orange rounded-2xl p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="font-bold text-sm flex items-center gap-1.5"
                            style={{ color: 'var(--s-orange-text)' }}
                          >
                            <Calendar className="w-4 h-4" /> THƯ MỜI PHỎNG VẤN ({iv.mode})
                          </span>
                          <span className="badge-blue px-2.5 py-0.5 rounded-full font-semibold">
                            {iv.status} {iv.result !== 'PENDING' ? `· ${iv.result}` : ''}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 utt-card rounded-xl p-3">
                          <div>
                            <span className="utt-subtle">Ngày hẹn:</span>{' '}
                            <strong>{formatDateVn(iv.interview_date)}</strong>
                          </div>
                          <div>
                            <span className="utt-subtle">Khung giờ:</span>{' '}
                            <strong>{iv.time_slot}</strong>
                          </div>
                          {iv.location_or_link && (
                            <div className="sm:col-span-2">
                              <span className="utt-subtle">
                                {iv.mode === 'ONLINE' ? 'Link họp:' : 'Địa điểm:'}
                              </span>{' '}
                              <strong style={{ color: 'var(--s-blue-text)' }}>
                                {iv.location_or_link}
                              </strong>
                            </div>
                          )}
                          {iv.notes && (
                            <div className="sm:col-span-2">
                              <span className="utt-subtle">Lời nhắn HR:</span> {iv.notes}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}

                    {/* Cover Letter & Status History Timeline */}
                    {app.cover_letter && (
                      <div className="p-3 rounded-xl utt-surface">
                        <span className="font-semibold">Thư giới thiệu đã gửi:</span>{' '}
                        <span className="utt-muted">{app.cover_letter}</span>
                      </div>
                    )}

                    {app.status_history && app.status_history.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t utt-divider">
                        <div className="font-semibold utt-subtle flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> Nhật ký xử lý hồ sơ (status_history)
                        </div>
                        {app.status_history.map((h, i) => (
                          <div
                            key={i}
                            className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg utt-surface"
                          >
                            <span>
                              <strong>{h.status}</strong>
                              {h.note ? ` — ${h.note}` : ''}
                            </span>
                            <span className="utt-subtle">{formatDateVn(h.changed_at)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Right 4 cols: Saved Jobs */}
          <aside className="lg:col-span-4 space-y-3">
            <h2 className="font-bold text-base flex items-center gap-1.5">
              <Bookmark className="w-4 h-4" style={{ color: 'var(--s-orange-text)' }} />
              <span>Việc làm đã lưu ({savedJobs.length})</span>
            </h2>

            {savedJobs.length === 0 ? (
              <div className="utt-card rounded-2xl p-5 text-xs utt-subtle">
                Chưa lưu tin tuyển dụng nào.
              </div>
            ) : (
              savedJobs.map((item) => {
                const job = typeof item.job_id === 'object' ? (item.job_id as Job) : null;
                const jid = job ? job._id : String(item.job_id);
                return (
                  <div key={item._id} className="utt-card rounded-2xl p-4 space-y-2 text-xs">
                    <div className="font-semibold text-sm">
                      {job?.title || `Tin #${jid.slice(-6)}`}
                    </div>
                    {job && (
                      <div className="utt-muted flex items-center gap-1">
                        <span>{job.company_snapshot?.name}</span>
                        <CheckCircle2
                          className="w-3.5 h-3.5"
                          style={{ color: 'var(--s-ok-text)' }}
                        />
                        <span>· {formatSalaryVnd(job.salary_range.min, job.salary_range.max)}</span>
                      </div>
                    )}
                    <div className="flex gap-2 pt-1">
                      <Link
                        to={`/jobs?selected=${jid}`}
                        className="px-3.5 py-1.5 rounded-full btn-utt-blue font-semibold"
                      >
                        Xem &amp; Ứng tuyển
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleUnsave(jid)}
                        className="px-3 py-1.5 rounded-full utt-surface cursor-pointer inline-flex items-center gap-1"
                        style={{ color: 'var(--s-err-text)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Bỏ lưu
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
