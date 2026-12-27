export type UserRole = 'CANDIDATE' | 'HR' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'LOCKED';
export type CompanyVerifiedStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';
export type JobWorkMode = 'ONSITE' | 'HYBRID' | 'REMOTE';
export type JobStatus = 'DRAFT' | 'OPEN' | 'CLOSED' | 'EXPIRED';
export type ApplicationStatus =
  | 'APPLIED'
  | 'SCREENING'
  | 'INTERVIEW'
  | 'OFFER'
  | 'HIRED'
  | 'REJECTED'
  | 'WITHDRAWN';
export type InterviewMode = 'ONLINE' | 'OFFLINE';
export type InterviewStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
export type InterviewResult = 'PENDING' | 'PASS' | 'FAIL';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface ApiSuccessResponse<T> {
  success: true;
  message?: string;
  data: T;
  pagination?: PaginationMeta;
}

export interface SafeUser {
  _id: string;
  email: string;
  full_name: string;
  role: UserRole;
  status: UserStatus;
  company_id: string | null;
  email_verified?: boolean;
  created_at: string;
  updated_at: string;
}

export interface EmailVerificationInfo {
  sent: boolean;
  mode: 'smtp' | 'ethereal' | 'dev_preview' | 'test' | 'failed';
  preview_url?: string;
}

export interface AuthPayload {
  access_token: string | null;
  user: SafeUser;
  email_verification?: EmailVerificationInfo;
}

export interface Company {
  _id: string;
  tax_code: string;
  name: string;
  logo_url: string;
  size: string;
  address: string;
  city: string;
  description: string;
  verified_status: CompanyVerifiedStatus;
  created_at: string;
  updated_at: string;
}

export interface CompanySnapshot {
  company_id: string;
  name: string;
  logo_url: string;
  city: string;
}

export interface SalaryRange {
  min: number;
  max: number;
  currency: string;
}

export interface JobLocation {
  city: string;
  address: string;
}

export interface Job {
  _id: string;
  title: string;
  description: string;
  search_normalized?: string;
  company_snapshot: CompanySnapshot;
  skills: string[];
  salary_range: SalaryRange;
  location: JobLocation;
  work_mode: JobWorkMode;
  hiring_quota: number;
  max_applications: number;
  applied_count: number;
  hired_count: number;
  deadline: string;
  status: JobStatus;
  archived_at?: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface JobFacetSearchData {
  results: {
    items: Job[];
    total: number;
  };
  by_city: Array<{ city: string; count: number }>;
  by_work_mode: Array<{ work_mode: JobWorkMode; count: number }>;
  by_salary_bucket: Array<{ bucket: number | string; label: string; count: number }>;
  by_skills: Array<{ skill: string; count: number }>;
}

export interface ResumeExperience {
  company: string;
  position: string;
  from: string;
  to: string | null;
  description: string;
}

export interface ResumeEducation {
  school: string;
  major: string;
  from: string;
  to: string | null;
  gpa: number | null;
}

export interface Resume {
  _id: string;
  candidate_id: string;
  title: string;
  summary: string;
  search_normalized?: string;
  skills: string[];
  experiences: ResumeExperience[];
  educations: ResumeEducation[];
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface SavedJobItem {
  _id: string;
  candidate_id: string;
  job_id: Job | string | null;
  created_at: string;
}

export interface ApplicationStatusHistory {
  status: ApplicationStatus;
  changed_by: string;
  note?: string;
  changed_at: string;
}

export interface PopulatedCandidate {
  _id: string;
  email: string;
  full_name: string;
  role?: UserRole;
  status?: UserStatus;
}

export interface PopulatedJobSummary {
  _id: string;
  title: string;
  work_mode: JobWorkMode;
  location: JobLocation;
  salary_range: SalaryRange;
  status?: JobStatus;
  archived_at?: string | null;
  company_snapshot: CompanySnapshot;
}

export interface PopulatedResumeSummary {
  _id: string;
  title: string;
  summary?: string;
  skills: string[];
  is_default?: boolean;
  experiences?: ResumeExperience[];
  educations?: ResumeEducation[];
}

export type ApplicationStatusChange = Extract<
  ApplicationStatus,
  'SCREENING' | 'OFFER' | 'REJECTED' | 'WITHDRAWN'
>;

export interface ApplicationItem {
  _id: string;
  candidate_id: PopulatedCandidate | string;
  job_id: PopulatedJobSummary | string;
  job_snapshot?: Pick<Job,
    'title' | 'description' | 'skills' | 'location' | 'work_mode' |
    'salary_range' | 'company_snapshot' | 'deadline'
  >;
  resume_id: PopulatedResumeSummary | string | null;
  resume_snapshot?: Omit<PopulatedResumeSummary, '_id'> | null;
  resume_snapshot_source?: 'BEFORE_EDIT';
  company_id: string;
  cover_letter: string;
  status: ApplicationStatus;
  status_history: ApplicationStatusHistory[];
  created_at: string;
  updated_at: string;
}

export interface InterviewItem {
  _id: string;
  application_id: { _id: string; status: ApplicationStatus } | string;
  job_id: PopulatedJobSummary | string;
  company_id: string;
  interviewer_id: PopulatedCandidate | string;
  candidate_id: PopulatedCandidate | string;
  interview_date: string;
  time_slot: string;
  mode: InterviewMode;
  location_or_link: string;
  result: InterviewResult;
  notes: string;
  status: InterviewStatus;
  created_at: string;
  updated_at: string;
}

export interface RecruitmentFunnelRow {
  company_id: string;
  job_id: string;
  company_name: string;
  job_title: string;
  job_status: string;
  hiring_quota: number;
  total_applications: number;
  scheduled_interviews: number;
  reached_interview_count: number;
  by_status: Record<ApplicationStatus, number>;
  interview_rate_pct: number;
  hire_rate_pct: number;
}

export interface HotSkillRow {
  skill: string;
  display_name: string;
  job_count: number;
  avg_salary_min: number;
  avg_salary_max: number;
  avg_salary: number;
}
