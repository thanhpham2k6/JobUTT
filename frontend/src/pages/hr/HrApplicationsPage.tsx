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
import {
  APP_STATUS_BADGE,
  formatDateTimeVi,
  JOB_STATUS_BADGE,
} from '../../utils/format';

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

const DEFAULT_ONLINE_LINK = 'https://meet.google.com/utt-interview';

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
  const [locationOrLink, setLocationOrLink] = useState(DEFAULT_ONLINE_LINK);
  const [notes, setNotes] = useState('Phỏng vấn chuyên môn kỹ thuật vòng 1');
  const [submitting, setSubmitting] = useState(false);

  const openScheduleModal = (app: ApplicationItem) => {
    setSchedulingApp(app);
    setTimeSlot('09:00-10:00');
    setMode('ONLINE');
    setLocationOrLink(DEFAULT_ONLINE_LINK);
    setNotes('Phỏng vấn chuyên môn kỹ thuật vòng 1');
  };

  const handleModeChange = (nextMode: InterviewMode) => {
    setMode(nextMode);
    const trimmed = locationOrLink.trim();
    if (nextMode === 'OFFLINE' && (trimmed === DEFAULT_ONLINE_LINK || /^https?:\/\//i.test(trimmed))) {
      setLocationOrLink('');
    } else if (nextMode === 'ONLINE' && !trimmed) {
      setLocationOrLink(DEFAULT_ONLINE_LINK);
    }
  };

  useEffect(() => {
    if (!schedulingApp) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSchedulingApp(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [schedulingApp]);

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
      await scheduleInterviewApi({
        application_id: schedulingApp._id,
        interview_date: new Date(`${interviewDate}T00:00:00.000Z`).toISOString(),
        time_slot: timeSlot.trim(),
        mode,
        location_or_link: locationOrLink.trim(),
        notes: notes.trim(),
      });
      showSuccess('Đặt lịch phỏng vấn thành công!');
      setSchedulingApp(null);
      await loadApps();
    } catch (err) {
      showError(err, 'Không thể đặt lịch phỏng vấn');
    } finally {
      setSubmitting(false);
    }
  };

  const handleHire = async (app: ApplicationItem) => {
    const note = window.prompt('Ghi chú xác nhận trúng tuyển (tùy chọn):', 'Đạt yêu cầu chuyên môn');
    if (note === null) return;

    try {
      const res = await hireApplicationApi(app._id, note);
      showSuccess(
        res.data.auto_closed
          ? 'Đã xác nhận trúng tuyển — Tin tuyển dụng đã tự động đóng do tuyển đủ chỉ tiêu.'
          : 'Đã xác nhận ứng viên trúng tuyển thành công!'
      );
      await loadApps();
    } catch (err) {
      showError(err, 'Không thể xác nhận trúng tuyển');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy-900">
            <Send className="h-6 w-6 text-utt-600" />
            Duyệt đơn ứng tuyển
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Xem hồ sơ ứng viên, sắp xếp lịch phỏng vấn và xác nhận kết quả tuyển dụng cho doanh nghiệp của bạn.
          </p>
        </div>

        <select
          aria-label="Lọc trạng thái đơn ứng tuyển"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as ApplicationStatus | '');
            setPage(1);
          }}
          className="input-base !w-52"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="APPLIED">Đã nộp</option>
          <option value="SCREENING">Đang sàng lọc</option>
          <option value="INTERVIEW">Phỏng vấn</option>
          <option value="OFFER">Đề nghị nhận việc</option>
          <option value="HIRED">Trúng tuyển</option>
          <option value="REJECTED">Từ chối</option>
          <option value="WITHDRAWN">Đã rút hồ sơ</option>
        </select>
      </div>

      {/* Modal Đặt lịch phỏng vấn */}
      {schedulingApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="schedule-modal-title"
            className="card w-full max-w-lg p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 id="schedule-modal-title" className="text-base font-bold text-navy-900">
                  Đặt lịch phỏng vấn
                </h2>
                <p className="text-xs text-slate-500">
                  Chọn ngày, khung giờ và hình thức phỏng vấn phù hợp với ứng viên.
                </p>
              </div>
              <button
                type="button"
                title="Đóng hộp thoại"
                aria-label="Đóng hộp thoại đặt lịch phỏng vấn"
                onClick={() => setSchedulingApp(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleScheduleSubmit} className="mt-4 space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="interview-date"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Ngày phỏng vấn *
                  </label>
                  <input
                    id="interview-date"
                    type="date"
                    required
                    value={interviewDate}
                    onChange={(e) => setInterviewDate(e.target.value)}
                    className="input-base"
                  />
                </div>
                <div>
                  <label
                    htmlFor="interview-time-slot"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Khung giờ *
                  </label>
                  <select
                    id="interview-time-slot"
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
                  <label
                    htmlFor="interview-mode"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Hình thức
                  </label>
                  <select
                    id="interview-mode"
                    value={mode}
                    onChange={(e) => handleModeChange(e.target.value as InterviewMode)}
                    className="input-base"
                  >
                    <option value="ONLINE">Trực tuyến</option>
                    <option value="OFFLINE">Trực tiếp</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="interview-location"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    {mode === 'ONLINE' ? 'Link họp trực tuyến' : 'Địa điểm / Phòng phỏng vấn'}
                  </label>
                  <input
                    id="interview-location"
                    type="text"
                    placeholder={
                      mode === 'ONLINE'
                        ? 'https://meet.google.com/...'
                        : 'VD: Phòng 302 - Nhà A1, 54 Triều Khúc, Hà Nội'
                    }
                    value={locationOrLink}
                    onChange={(e) => setLocationOrLink(e.target.value)}
                    className="input-base"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="interview-notes"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Ghi chú
                </label>
                <textarea
                  id="interview-notes"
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
                <button type="submit" disabled={submitting} className="btn-utt">
                  <CalendarPlus className="h-4 w-4" />
                  {submitting ? 'Đang lưu lịch...' : 'Xác nhận đặt lịch'}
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

                    <div className="mt-1 text-xs font-semibold text-utt-700">
                      Vị trí: {job ? job.title : String(app.job_id)}
                      {job?.status && (
                        <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          {JOB_STATUS_BADGE[job.status]?.label ?? job.status}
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
                      Nộp lúc: {formatDateTimeVi(app.created_at)} · Tiến trình:{' '}
                      {app.status_history
                        .filter((h, idx, arr) => idx === 0 || h.status !== arr[idx - 1].status)
                        .map((h) => APP_STATUS_BADGE[h.status]?.label ?? h.status)
                        .join(' → ')}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!canAct}
                      onClick={() => openScheduleModal(app)}
                      className="btn-secondary !px-3 !py-1.5 text-xs"
                    >
                      <CalendarPlus className="h-3.5 w-3.5 text-utt-600" />
                      Đặt lịch PV
                    </button>
                    <button
                      type="button"
                      disabled={!canAct}
                      onClick={() => handleHire(app)}
                      className="btn-utt !px-3 !py-1.5 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Xác nhận trúng tuyển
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
