import {
  ApplicationStatus,
  CompanyVerifiedStatus,
  InterviewMode,
  InterviewResult,
  InterviewStatus,
  JobStatus,
  JobWorkMode,
  UserRole,
} from '../types/api';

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

// Các trường ngày trên biểu mẫu tuyển dụng sử dụng giờ Việt Nam (UTC+7).
export function vietnamDateInput(value: string | number = Date.now()): string {
  return new Date(new Date(value).getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
}

export function endOfVietnamDay(day: string): string {
  return new Date(`${day}T23:59:59.999+07:00`).toISOString();
}

export function formatDateVi(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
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
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ROLE_LABELS: Record<UserRole, string> = {
  CANDIDATE: 'Ứng viên',
  HR: 'Nhà tuyển dụng',
  ADMIN: 'Quản trị viên',
};

export const WORK_MODE_LABELS: Record<JobWorkMode, string> = {
  ONSITE: 'Tại văn phòng',
  HYBRID: 'Linh hoạt',
  REMOTE: 'Làm việc từ xa',
};

export const INTERVIEW_MODE_LABELS: Record<InterviewMode, string> = {
  ONLINE: 'Trực tuyến',
  OFFLINE: 'Trực tiếp',
};

export const INTERVIEW_RESULT_LABELS: Record<InterviewResult, string> = {
  PENDING: 'Chờ kết quả',
  PASS: 'Đạt',
  FAIL: 'Chưa đạt',
};

export const JOB_STATUS_BADGE: Record<JobStatus, { label: string; cls: string }> = {
  OPEN: { label: 'Đang tuyển', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  DRAFT: { label: 'Bản nháp', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  CLOSED: { label: 'Đã đóng', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  EXPIRED: { label: 'Hết hạn', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
};

export const VERIFIED_STATUS_BADGE: Record<CompanyVerifiedStatus, { label: string; cls: string }> = {
  VERIFIED: { label: 'Đã xác thực', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  PENDING: { label: 'Chờ duyệt', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  REJECTED: { label: 'Từ chối', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export const APP_STATUS_BADGE: Record<ApplicationStatus, { label: string; cls: string }> = {
  APPLIED: { label: 'Đã nộp', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  SCREENING: { label: 'Đang sàng lọc', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  INTERVIEW: { label: 'Phỏng vấn', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  OFFER: { label: 'Đề nghị nhận việc', cls: 'bg-purple-50 text-purple-700 border-purple-200' },
  HIRED: { label: 'Trúng tuyển', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REJECTED: { label: 'Từ chối', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  WITHDRAWN: { label: 'Đã rút hồ sơ', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export const INTERVIEW_STATUS_BADGE: Record<InterviewStatus, { label: string; cls: string }> = {
  SCHEDULED: { label: 'Đã đặt lịch', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  COMPLETED: { label: 'Hoàn thành', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  CANCELLED: { label: 'Đã hủy', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
};
