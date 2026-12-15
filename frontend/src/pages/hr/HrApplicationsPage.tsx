import React, { useCallback, useEffect, useState } from 'react';
import { CalendarPlus, CheckCircle2, FileText, Send, X } from 'lucide-react';
import {
  hireApplicationApi,
  listApplicationsApi,
  scheduleInterviewApi,
} from '../../api/services';
import { PaginationBar } from '../../components/PaginationBar';
import { useToast } from '../../context/ToastContext';
import {
  ApplicationItem,
  ApplicationStatus,
  InterviewMode,
  PaginationMeta,
  PopulatedCandidate,
  PopulatedJobSummary,
  PopulatedResumeSummary,
} from '../../types/api';
import { APP_STATUS_BADGE, formatDateTimeVi } from '../../utils/format';

const TIME_SLOTS = [
  '08:30-09:30',
  '09:00-10:00',
  '09:30-10:30',
  '10:30-11:30',
  '13:30-14:30',
  '14:00-15:00',
  '15:30-16:30',
  '16:30-17:30',
];

export const HrApplicationsPage: React.FC = () => {
  const { showSuccess, showError } = useToast();

  const [items, setItems] = useState<ApplicationItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | ''>('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    total_pages: 1,
  });
  const [loading, setLoading] = useState(true);

  // Modal đặt lịch PV (ACID Luồng 2)
  const [schedulingApp, setSchedulingApp] = useState<ApplicationItem | null>(null);
  const [interviewDate, setInterviewDate] = useState(
    new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10)
  );
  const [timeSlot, setTimeSlot] = useState('09:00-10:00');
  const [mode, setMode] = useState<InterviewMode>('ONLINE');
  const [locationOrLink, setLocationOrLink] = useState('https://meet.google.com/utt-interview');
  const [notes, setNotes] = useState('Phỏng vấn chuyên môn kỹ thuật vòng 1');
  const [submitting, setSubmitting] = useState(false);

  const loadApps = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listApplicationsApi({
        status: statusFilter || undefined,
        page,
        limit: 10,
      });
      setItems(res.items);
      setPagination(res.pagination);
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page, showError]);

  useEffect(() => {
    void loadApps();
  }, [loadApps]);

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedulingApp) return;
    setSubmitting(true);
    try {
      const res = await scheduleInterviewApi({
        application_id: schedulingApp._id,
        interview_date: new Date(`${interviewDate}T00:00:00.000Z`).toISOString(),
        time_slot: timeSlot.trim(),
        mode,
        location_or_link: locationOrLink.trim(),
        notes: notes.trim(),
      });
      showSuccess(
        res.message || 'Đặt lịch phỏng vấn thành công (chuyển đơn sang INTERVIEW)',
        '201 Created · ACID Luồng 2'
      );
      setSchedulingApp(null);
      await loadApps();
    } catch (err) {
      showError(err, 'Đặt lịch bị từ chối (Partial Unique + Rollback)');
    } finally {
      setSubmitting(false);
    }
  };

  const handleHire = async (app: ApplicationItem) => {
    const note = window.prompt('Ghi chú chốt trúng tuyển HIRED (tùy chọn):', 'Đạt yêu cầu chuyên môn — Chốt HIRED');
    if (note === null) return;

    try {
      const res = await hireApplicationApi(app._id, note);
      const badge = res.data.auto_closed
        ? `200 OK · AUTO-CLOSED (${res.data.job.hired_count}/${res.data.job.hiring_quota})`
        : `200 OK · HIRED (${res.data.job.hired_count}/${res.data.job.hiring_quota})`;
      showSuccess(res.message || 'Chốt trúng tuyển HIRED thành công', badge);
      await loadApps();
    } catch (err) {
      showError(err, 'Không thể chốt HIRED (ACID Rollback)');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy-900">
            <Send className="h-6 w-6 text-tealbrand-600" />
            Duyệt đơn ứng tuyển (Cô lập company_id · ACID Luồng 2 &amp; 3)
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            HR chỉ thấy đơn thuộc đúng <code className="font-mono">company_id</code> của mình. Đặt
            lịch trùng ca trả <strong>HTTP 409</strong> (rollback trạng thái đơn); Chốt{' '}
            <strong>HIRED</strong> đủ chỉ tiêu tự chuyển tin sang{' '}
            <code className="font-mono">CLOSED</code>.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as ApplicationStatus | '');
            setPage(1);
          }}
          className="input-base !w-52"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="APPLIED">APPLIED</option>
          <option value="SCREENING">SCREENING</option>
          <option value="INTERVIEW">INTERVIEW</option>
          <option value="OFFER">OFFER</option>
          <option value="HIRED">HIRED</option>
          <option value="REJECTED">REJECTED</option>
          <option value="WITHDRAWN">WITHDRAWN</option>
        </select>
      </div>

      {/* Modal Đặt lịch phỏng vấn */}
      {schedulingApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="card w-full max-w-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-navy-900">
                  Đặt lịch phỏng vấn (ACID Luồng 2)
                </h2>
                <p className="text-xs text-slate-500">
                  Bảo vệ chống trùng ca bằng 2 Partial Unique Index (<code className="font-mono">status: &quot;SCHEDULED&quot;</code>)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSchedulingApp(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleScheduleSubmit} className="mt-4 space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Ngày phỏng vấn *
                  </label>
                  <input
                    type="date"
                    required
                    value={interviewDate}
                    onChange={(e) => setInterviewDate(e.target.value)}
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Khung giờ (time_slot) *
                  </label>
                  <select
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="input-base"
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Hình thức</label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as InterviewMode)}
                    className="input-base"
                  >
                    <option value="ONLINE">ONLINE</option>
                    <option value="OFFLINE">OFFLINE</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Link họp / Phòng phỏng vấn
                  </label>
                  <input
                    type="text"
                    value={locationOrLink}
                    onChange={(e) => setLocationOrLink(e.target.value)}
                    className="input-base"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Ghi chú</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="input-base"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSchedulingApp(null)}
                  className="btn-secondary"
                >
                  Đóng
                </button>
                <button type="submit" disabled={submitting} className="btn-teal">
                  <CalendarPlus className="h-4 w-4" />
                  {submitting ? 'Đang chạy ACID...' : 'Xác nhận đặt lịch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <div className="card p-8 text-center text-sm text-slate-500">Đang tải danh sách đơn...</div>
      ) : items.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-600">
          Không có đơn ứng tuyển nào thuộc công ty khớp bộ lọc.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((app) => {
            const cand =
              typeof app.candidate_id === 'object' ? (app.candidate_id as PopulatedCandidate) : null;
            const job =
              typeof app.job_id === 'object' ? (app.job_id as PopulatedJobSummary) : null;
            const resume =
              typeof app.resume_id === 'object' ? (app.resume_id as PopulatedResumeSummary) : null;
            const badge = APP_STATUS_BADGE[app.status];
            const canAct =
              app.status !== 'HIRED' && app.status !== 'REJECTED' && app.status !== 'WITHDRAWN';

            return (
              <div key={app._id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-navy-900">
                        {cand ? cand.full_name : 'Ứng viên'}
                      </span>
                      {cand && <span className="text-xs text-slate-500">({cand.email})</span>}
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <div className="mt-1 text-xs font-semibold text-tealbrand-700">
                      Vị trí: {job ? job.title : String(app.job_id)}
                      {job?.status && (
                        <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                          Job: {job.status}
                        </span>
                      )}
                    </div>

                    {resume && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                        <FileText className="h-3.5 w-3.5 text-navy-700" />
                        <span className="font-medium">{resume.title}:</span>
                        {resume.skills.slice(0, 5).map((s) => (
                          <span
                            key={s}
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-2 text-[11px] text-slate-400">
                      Nộp lúc: {formatDateTimeVi(app.created_at)} · Lịch sử trạng thái:{' '}
                      {app.status_history.map((h) => h.status).join(' → ')}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!canAct}
                      onClick={() => setSchedulingApp(app)}
                      className="btn-secondary !px-3 !py-1.5 text-xs"
                    >
                      <CalendarPlus className="h-3.5 w-3.5 text-tealbrand-600" />
                      Đặt lịch PV
                    </button>
                    <button
                      type="button"
                      disabled={!canAct}
                      onClick={() => handleHire(app)}
                      className="btn-teal !px-3 !py-1.5 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Chốt HIRED
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PaginationBar pagination={pagination} onPageChange={(p) => setPage(p)} />
    </div>
  );
};
