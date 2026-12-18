import { ApplicationStatus, CompanyVerifiedStatus, InterviewStatus, JobStatus, JobWorkMode } from '../types/api';

export function formatSalaryVnd(amount: number): string {
  if (!Number.isFinite(amount)) return '0 đ';
  if (amount >= 1_000_000) {
    const tr = amount / 1_000_000;
    return `${Number.isInteger(tr) ? tr : tr.toFixed(1)} triệu`;
  }
  return `${amount.toLocaleString('vi-VN')} đ`;
}

export function formatSalaryRange(min: number, max: number, currency = 'VND'): string {
  if (currency.toUpperCase() === 'VND') {
    return `${formatSalaryVnd(min)} – ${formatSalaryVnd(max)}`;
  }
  return `${min.toLocaleString('vi-VN')} – ${max.toLocaleString('vi-VN')} ${currency}`;
}

export function formatDateVi(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatDateTimeVi(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const WORK_MODE_LABELS: Record<JobWorkMode, string> = {
  ONSITE: 'Tại văn phòng',
  HYBRID: 'Linh hoạt (Hybrid)',
  REMOTE: 'Từ xa (Remote)',
};

export const JOB_STATUS_BADGE: Record<JobStatus, { label: string; cls: string }> = {
  OPEN: { label: 'Đang tuyển (OPEN)', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  DRAFT: { label: 'Bản nháp (DRAFT)', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  CLOSED: { label: 'Đã đóng (CLOSED)', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  EXPIRED: { label: 'Hết hạn (EXPIRED)', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
};

export const VERIFIED_STATUS_BADGE: Record<CompanyVerifiedStatus, { label: string; cls: string }> = {
  VERIFIED: { label: 'Đã xác thực (VERIFIED)', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  PENDING: { label: 'Chờ duyệt (PENDING)', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  REJECTED: { label: 'Từ chối (REJECTED)', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export const APP_STATUS_BADGE: Record<ApplicationStatus, { label: string; cls: string }> = {
  APPLIED: { label: 'Đã nộp (APPLIED)', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  SCREENING: { label: 'Sàng lọc (SCREENING)', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  INTERVIEW: { label: 'Phỏng vấn (INTERVIEW)', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  OFFER: { label: 'Đề nghị (OFFER)', cls: 'bg-purple-50 text-purple-700 border-purple-200' },
  HIRED: { label: 'Trúng tuyển (HIRED)', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REJECTED: { label: 'Từ chối (REJECTED)', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  WITHDRAWN: { label: 'Đã rút (WITHDRAWN)', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export const INTERVIEW_STATUS_BADGE: Record<InterviewStatus, { label: string; cls: string }> = {
  SCHEDULED: { label: 'Đã đặt lịch (SCHEDULED)', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  COMPLETED: { label: 'Hoàn thành (COMPLETED)', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  CANCELLED: { label: 'Đã hủy (CANCELLED)', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
};
