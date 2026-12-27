import type { ApplicationStatus, Job } from '../types/api';
import { JOB_STATUS_BADGE } from './format';

export function isActiveApplication(status: ApplicationStatus): boolean {
  return ['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER'].includes(status);
}

export function applicationBlockedReason(job: Job): string {
  if (job.hired_count >= job.hiring_quota) return 'Đã tuyển đủ';
  if (job.status !== 'OPEN') return JOB_STATUS_BADGE[job.status].label;
  if (Date.parse(job.deadline) <= Date.now()) return 'Hết hạn ứng tuyển';
  if (job.applied_count >= job.max_applications) return 'Đã nhận đủ hồ sơ';
  return '';
}
