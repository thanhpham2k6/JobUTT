import { axiosClient } from './axiosClient';
import {
  ApiSuccessResponse,
  ApplicationItem,
  ApplicationStatus,
  ApplicationStatusChange,
  Company,
  CompanyVerifiedStatus,
  EmailVerificationInfo,
  HotSkillRow,
  InterviewItem,
  InterviewMode,
  InterviewResult,
  InterviewStatus,
  Job,
  JobFacetSearchData,
  JobStatus,
  JobWorkMode,
  PaginationMeta,
  RecruitmentFunnelRow,
  Resume,
  ResumeEducation,
  ResumeExperience,
  SafeUser,
  SavedJobItem,
  UserRole,
  UserStatus,
} from '../types/api';

// ---------- AUTH EMAIL VERIFICATION ----------
export async function verifyEmailApi(token: string) {
  const res = await axiosClient.post<ApiSuccessResponse<SafeUser>>('/auth/verify-email', {
    token,
  });
  return res.data;
}

export async function resendVerificationApi(email?: string) {
  const trimmed = email?.trim();
  const res = await axiosClient.post<
    ApiSuccessResponse<{ email: string; email_verification: EmailVerificationInfo }>
  >(
    '/auth/resend-verification',
    trimmed ? { email: trimmed } : {},
    trimmed ? ({ skipAuth: true } as Record<string, unknown>) : undefined
  );
  return res.data;
}

export interface SearchJobsParams {
  disjunctive?: boolean;
  q?: string;
  city?: string;
  work_mode?: JobWorkMode;
  skill?: string;
  salary_min?: number;
  salary_max?: number;
  status?: JobStatus;
  page?: number;
  limit?: number;
}

export async function searchJobsApi(params: SearchJobsParams, signal?: AbortSignal): Promise<{
  data: JobFacetSearchData;
  pagination: PaginationMeta;
  elapsedMs: number;
}> {
  const clean: Record<string, string | number> = {};
  if (params.disjunctive) clean.disjunctive = 'true';
  if (params.q?.trim()) clean.q = params.q.trim();
  if (params.city) clean.city = params.city;
  if (params.work_mode) clean.work_mode = params.work_mode;
  if (params.skill) clean.skill = params.skill;
  if (params.salary_min !== undefined) clean.salary_min = params.salary_min;
  if (params.salary_max !== undefined) clean.salary_max = params.salary_max;
  if (params.status) clean.status = params.status;
  if (params.page) clean.page = params.page;
  if (params.limit) clean.limit = params.limit;

  const t0 = performance.now();
  const res = await axiosClient.get<ApiSuccessResponse<JobFacetSearchData>>('/jobs/search', {
    params: clean,
    signal,
  });
  const elapsedMs = Math.round(performance.now() - t0);
  return {
    data: res.data.data,
    pagination: res.data.pagination!,
    elapsedMs,
  };
}

export async function listJobsApi(params: {
  company_id?: string;
  status?: JobStatus;
  city?: string;
  work_mode?: JobWorkMode;
  page?: number;
  limit?: number;
}) {
  const res = await axiosClient.get<ApiSuccessResponse<Job[]>>('/jobs', { params });
  return { items: res.data.data, pagination: res.data.pagination! };
}

export async function getJobByIdApi(id: string, signal?: AbortSignal): Promise<Job> {
  const res = await axiosClient.get<ApiSuccessResponse<Job>>(`/jobs/${id}`, { signal });
  return res.data.data;
}

export async function createJobApi(payload: {
  title: string;
  description: string;
  skills: string[];
  salary_range: { min: number; max: number; currency: string };
  location: { city: string; address: string };
  work_mode: JobWorkMode;
  hiring_quota: number;
  max_applications: number;
  deadline: string;
  status: JobStatus;
}) {
  const res = await axiosClient.post<ApiSuccessResponse<Job>>('/jobs', payload);
  return res.data;
}

export async function updateJobApi(
  id: string,
  payload: Partial<{
    title: string;
    description: string;
    skills: string[];
    salary_range: { min: number; max: number; currency: string };
    location: { city: string; address: string };
    work_mode: JobWorkMode;
    hiring_quota: number;
    max_applications: number;
    deadline: string;
    status: JobStatus;
  }>
) {
  const res = await axiosClient.patch<ApiSuccessResponse<Job>>(`/jobs/${id}`, payload);
  return res.data;
}

export async function deleteJobApi(id: string) {
  const res = await axiosClient.delete<ApiSuccessResponse<{ _id: string }>>(`/jobs/${id}`);
  return res.data;
}

// ---------- COMPANIES ----------
export async function listCompaniesApi(params: {
  verified_status?: CompanyVerifiedStatus;
  city?: string;
  page?: number;
  limit?: number;
}) {
  const res = await axiosClient.get<ApiSuccessResponse<Company[]>>('/companies', { params });
  return { items: res.data.data, pagination: res.data.pagination! };
}

export async function getCompanyByIdApi(id: string): Promise<Company> {
  const res = await axiosClient.get<ApiSuccessResponse<Company>>(`/companies/${id}`);
  return res.data.data;
}

export async function createCompanyApi(payload: {
  tax_code: string;
  name: string;
  logo_url?: string;
  size?: string;
  address?: string;
  city?: string;
  description?: string;
}) {
  const res = await axiosClient.post<ApiSuccessResponse<Company>>('/companies', payload);
  return res.data;
}

export async function updateCompanyApi(
  id: string,
  payload: Partial<{
    name: string;
    logo_url: string;
    size: string;
    address: string;
    city: string;
    description: string;
  }>
) {
  const res = await axiosClient.patch<ApiSuccessResponse<Company>>(`/companies/${id}`, payload);
  return res.data;
}

export async function verifyCompanyApi(
  id: string,
  verified_status: Extract<CompanyVerifiedStatus, 'VERIFIED' | 'REJECTED'>
) {
  const res = await axiosClient.patch<ApiSuccessResponse<Company>>(
    `/companies/${id}/verify`,
    { verified_status }
  );
  return res.data;
}

// ---------- RESUMES ----------
export async function listMyResumesApi(params: { page?: number; limit?: number } = {}) {
  const res = await axiosClient.get<ApiSuccessResponse<Resume[]>>('/resumes/me', { params });
  return { items: res.data.data, pagination: res.data.pagination! };
}

export async function createResumeApi(payload: {
  title: string;
  summary: string;
  skills: string[];
  experiences: ResumeExperience[];
  educations: ResumeEducation[];
  is_default: boolean;
}) {
  const res = await axiosClient.post<ApiSuccessResponse<Resume>>('/resumes', payload);
  return res.data;
}

export async function updateResumeApi(
  id: string,
  payload: Partial<{
    title: string;
    summary: string;
    skills: string[];
    experiences: ResumeExperience[];
    educations: ResumeEducation[];
    is_default: boolean;
  }>
) {
  const res = await axiosClient.patch<ApiSuccessResponse<Resume>>(`/resumes/${id}`, payload);
  return res.data;
}

export async function deleteResumeApi(id: string) {
  const res = await axiosClient.delete<ApiSuccessResponse<{ _id: string }>>(`/resumes/${id}`);
  return res.data;
}

// ---------- SAVED JOBS ----------
export async function listSavedJobsApi(params: { page?: number; limit?: number } = {}) {
  const res = await axiosClient.get<ApiSuccessResponse<SavedJobItem[]>>('/saved-jobs', {
    params,
  });
  return { items: res.data.data, pagination: res.data.pagination! };
}

export async function saveJobApi(job_id: string) {
  const res = await axiosClient.post<ApiSuccessResponse<SavedJobItem>>('/saved-jobs', {
    job_id,
  });
  return res.data;
}

export async function unsaveJobApi(jobId: string) {
  const res = await axiosClient.delete<ApiSuccessResponse<{ job_id: string }>>(
    `/saved-jobs/${jobId}`
  );
  return res.data;
}

// ---------- APPLICATIONS (ACID #1 & #3) ----------
export async function applyJobApi(payload: {
  job_id: string;
  resume_id: string;
  cover_letter: string;
}) {
  const res = await axiosClient.post<
    ApiSuccessResponse<{
      application: ApplicationItem;
      job_applied_count: number;
      job_max_applications: number;
    }>
  >('/applications', payload);
  return res.data;
}

export async function listApplicationsApi(params: {
  job_id?: string;
  status?: ApplicationStatus;
  company_id?: string;
  page?: number;
  limit?: number;
}, signal?: AbortSignal) {
  const res = await axiosClient.get<ApiSuccessResponse<ApplicationItem[]>>('/applications', {
    params,
    signal,
  });
  return { items: res.data.data, pagination: res.data.pagination! };
}

export async function getApplicationApi(id: string, signal?: AbortSignal) {
  const res = await axiosClient.get<ApiSuccessResponse<ApplicationItem>>(
    `/applications/${id}`,
    { signal }
  );
  return res.data.data;
}

export async function updateApplicationStatusApi(
  id: string,
  status: ApplicationStatusChange,
  note?: string
) {
  const res = await axiosClient.patch<ApiSuccessResponse<ApplicationItem>>(
    `/applications/${id}/status`,
    { status, note }
  );
  return res.data.data;
}

export async function hireApplicationApi(applicationId: string, note?: string) {
  const res = await axiosClient.patch<
    ApiSuccessResponse<{
      application: ApplicationItem;
      job: {
        _id: string;
        title: string;
        hired_count: number;
        hiring_quota: number;
        status: JobStatus;
      };
      auto_closed: boolean;
    }>
  >(`/applications/${applicationId}/hire`, note ? { note } : {});
  return res.data;
}

// ---------- INTERVIEWS (ACID #2) ----------
export async function scheduleInterviewApi(payload: {
  application_id: string;
  interview_date: string;
  time_slot: string;
  mode: InterviewMode;
  location_or_link?: string;
  notes?: string;
}) {
  const res = await axiosClient.post<
    ApiSuccessResponse<{ interview: InterviewItem; application: ApplicationItem }>
  >('/interviews', payload);
  return res.data;
}

export async function listInterviewsApi(params: {
  job_id?: string;
  application_id?: string;
  status?: InterviewStatus;
  page?: number;
  limit?: number;
}) {
  const res = await axiosClient.get<ApiSuccessResponse<InterviewItem[]>>('/interviews', {
    params,
  });
  return { items: res.data.data, pagination: res.data.pagination! };
}

export async function updateInterviewStatusApi(
  interviewId: string,
  payload: {
    status: Extract<InterviewStatus, 'COMPLETED' | 'CANCELLED'>;
    result?: InterviewResult;
    notes?: string;
  }
) {
  const res = await axiosClient.patch<ApiSuccessResponse<InterviewItem>>(
    `/interviews/${interviewId}/status`,
    payload
  );
  return res.data;
}

// ---------- ANALYTICS (2 READ-ONLY VIEWS via jobutt_report_ro) ----------
export async function getRecruitmentFunnelApi(params: {
  company_id?: string;
  job_id?: string;
  page?: number;
  limit?: number;
}) {
  const res = await axiosClient.get<ApiSuccessResponse<RecruitmentFunnelRow[]>>(
    '/analytics/recruitment-funnel',
    { params }
  );
  return { items: res.data.data, pagination: res.data.pagination! };
}

export async function getHotSkillsApi(limit = 15) {
  const res = await axiosClient.get<ApiSuccessResponse<HotSkillRow[]>>(
    '/analytics/hot-skills',
    { params: { limit } }
  );
  return res.data.data;
}

// ---------- USERS (ADMIN) ----------
export async function listUsersApi(params: {
  role?: UserRole;
  status?: UserStatus;
  page?: number;
  limit?: number;
}) {
  const res = await axiosClient.get<ApiSuccessResponse<SafeUser[]>>('/users', { params });
  return { items: res.data.data, pagination: res.data.pagination! };
}

export async function updateUserStatusApi(userId: string, status: UserStatus) {
  const res = await axiosClient.patch<ApiSuccessResponse<SafeUser>>(
    `/users/${userId}/status`,
    { status }
  );
  return res.data;
}
