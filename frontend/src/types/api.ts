export type UserRole = 'ADMIN' | 'HR' | 'CANDIDATE';
export type UserStatus = 'ACTIVE' | 'LOCKED';
export type WorkMode = 'ONSITE' | 'HYBRID' | 'REMOTE';
export type JobStatus = 'DRAFT' | 'OPEN' | 'CLOSED' | 'EXPIRED';
export type CompanyVerifiedStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';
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

export interface User {
  _id: string;
  email: string;
  full_name: string;
  role: UserRole;
  status: UserStatus;
  company_id: string | null;
  created_at: string;
  updated_at: string;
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
  verified_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Job {
  _id: string;
  title: string;
  description: string;
  company_snapshot: {
    company_id: string;
    name: string;
    logo_url: string;
    city: string;
  };
  skills: string[];
  salary_range: {
    min: number;
    max: number;
    currency: string;
  };
  location: {
    city: string;
    address: string;
  };
  work_mode: WorkMode;
  hiring_quota: number;
  max_applications: number;
  applied_count: number;
  hired_count: number;
  deadline: string;
  status: JobStatus;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface JobSearchFacetData {
  results: {
    items: Job[];
    total: number;
  };
  by_city: { city: string; count: number }[];
  by_work_mode: { work_mode: WorkMode; count: number }[];
  by_salary_bucket: {
    bucket?: string;
    label?: string;
    _id?: string | number;
    min?: number | null;
    max?: number | null;
    count: number;
  }[];
  by_skills: { skill: string; count: number }[];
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
  skills: string[];
  experiences: ResumeExperience[];
  educations: ResumeEducation[];
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface SavedJob {
  _id: string;
  candidate_id: string;
  job_id: string | Job;
  created_at: string;
}

export interface ApplicationStatusHistory {
  status: ApplicationStatus;
  changed_by: string;
  note: string;
  changed_at: string;
}

export interface Application {
  _id: string;
  candidate_id: string | { _id: string; full_name?: string; email?: string };
  job_id: string | Job;
  resume_id: string | Resume;
  company_id: string;
  cover_letter: string;
  status: ApplicationStatus;
  status_history: ApplicationStatusHistory[];
  created_at: string;
  updated_at: string;
}

export interface Interview {
  _id: string;
  application_id: string | Application;
  job_id: string | Job;
  company_id: string;
  interviewer_id: string | { _id: string; full_name?: string; email?: string };
  candidate_id: string | { _id: string; full_name?: string; email?: string };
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

export interface FunnelItem {
  company_id: string;
  job_id: string;
  company_name: string;
  job_title: string;
  job_status: string;
  hiring_quota: number;
  total_applications: number;
  scheduled_interviews: number;
  by_status: Record<ApplicationStatus, number>;
  interview_rate_pct: number;
  hire_rate_pct: number;
}

export interface HotSkillItem {
  skill: string;
  display_name: string;
  job_count: number;
  avg_salary_min: number;
  avg_salary_max: number;
  avg_salary: number;
}
