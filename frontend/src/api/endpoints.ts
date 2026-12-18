import type {
  Application,
  Company,
  CompanyVerifiedStatus,
  FunnelItem,
  HotSkillItem,
  Interview,
  InterviewMode,
  InterviewResult,
  Job,
  JobSearchFacetData,
  JobStatus,
  PaginationMeta,
  Resume,
  ResumeEducation,
  ResumeExperience,
  SavedJob,
  User,
  UserRole,
  UserStatus,
  WorkMode,
} from '../types/api';
import { apiClient } from './client';

export const healthApi = {
  get: async () => {
    const res = await apiClient.get<{
      status: string;
      database: string;
      reportDatabase: string;
      replicaSet: string;
    }>('/health');
    return res.data;
  },
};

export const authApi = {
  login: async (payload: { email: string; password: string }) => {
    const res = await apiClient.post<{
      success: boolean;
      message: string;
      data: { access_token: string; user: User };
    }>('/auth/login', payload);
    return res.data;
  },
  register: async (payload: {
    email: string;
    password: string;
    full_name: string;
    role: 'CANDIDATE' | 'HR';
  }) => {
    const res = await apiClient.post<{
      success: boolean;
      message: string;
      data: { access_token: string; user: User };
    }>('/auth/register', payload);
    return res.data;
  },
  me: async () => {
    const res = await apiClient.get<{ success: boolean; data: User }>('/auth/me');
    return res.data.data;
  },
};

export const usersApi = {
  list: async (params?: { page?: number; limit?: number; role?: UserRole; status?: UserStatus }) => {
    const res = await apiClient.get<{
      success: boolean;
      data: User[];
      pagination: PaginationMeta;
    }>('/users', { params });
    return res.data;
  },
  updateStatus: async (id: string, status: UserStatus) => {
    const res = await apiClient.patch<{
      success: boolean;
      message: string;
      data: User;
    }>(`/users/${id}/status`, { status });
    return res.data;
  },
};

export const companiesApi = {
  list: async (params?: {
    page?: number;
    limit?: number;
    verified_status?: CompanyVerifiedStatus;
    city?: string;
  }) => {
    const res = await apiClient.get<{
      success: boolean;
      data: Company[];
      pagination: PaginationMeta;
    }>('/companies', { params });
    return res.data;
  },
  getById: async (id: string) => {
    const res = await apiClient.get<{ success: boolean; data: Company }>(
      `/companies/${id}`
    );
    return res.data.data;
  },
  create: async (payload: {
    tax_code: string;
    name: string;
    logo_url?: string;
    size?: string;
    address?: string;
    city?: string;
    description?: string;
  }) => {
    const res = await apiClient.post<{
      success: boolean;
      message: string;
      data: Company;
    }>('/companies', payload);
    return res.data;
  },
  update: async (
    id: string,
    payload: Partial<{
      name: string;
      logo_url: string;
      size: string;
      address: string;
      city: string;
      description: string;
    }>
  ) => {
    const res = await apiClient.patch<{
      success: boolean;
      message: string;
      data: Company;
    }>(`/companies/${id}`, payload);
    return res.data;
  },
  verify: async (id: string, verified_status: 'VERIFIED' | 'REJECTED') => {
    const res = await apiClient.patch<{
      success: boolean;
      message: string;
      data: Company;
    }>(`/companies/${id}/verify`, { verified_status });
    return res.data;
  },
};

export const jobsApi = {
  search: async (params?: {
    q?: string;
    city?: string;
    work_mode?: WorkMode;
    skill?: string;
    salary_min?: number;
    salary_max?: number;
    status?: JobStatus;
    page?: number;
    limit?: number;
  }) => {
    const res = await apiClient.get<{
      success: boolean;
      data: JobSearchFacetData;
      pagination: PaginationMeta;
    }>('/jobs/search', { params });
    return res.data;
  },
  list: async (params?: {
    page?: number;
    limit?: number;
    status?: JobStatus;
    city?: string;
    work_mode?: WorkMode;
    company_id?: string;
  }) => {
    const res = await apiClient.get<{
      success: boolean;
      data: Job[];
      pagination: PaginationMeta;
    }>('/jobs', { params });
    return res.data;
  },
  getById: async (id: string) => {
    const res = await apiClient.get<{ success: boolean; data: Job }>(`/jobs/${id}`);
    return res.data.data;
  },
  create: async (payload: {
    title: string;
    description: string;
    skills: string[];
    salary_range: { min: number; max: number; currency: string };
    location: { city: string; address: string };
    work_mode: WorkMode;
    hiring_quota: number;
    max_applications: number;
    deadline: string;
    status?: JobStatus;
  }) => {
    const res = await apiClient.post<{
      success: boolean;
      message: string;
      data: Job;
    }>('/jobs', payload);
    return res.data;
  },
  update: async (id: string, payload: Record<string, unknown>) => {
    const res = await apiClient.patch<{
      success: boolean;
      message: string;
      data: Job;
    }>(`/jobs/${id}`, payload);
    return res.data;
  },
  remove: async (id: string) => {
    const res = await apiClient.delete<{ success: boolean; message: string }>(
      `/jobs/${id}`
    );
    return res.data;
  },
};

export const resumesApi = {
  listMine: async (params?: { page?: number; limit?: number }) => {
    const res = await apiClient.get<{
      success: boolean;
      data: Resume[];
      pagination: PaginationMeta;
    }>('/resumes/me', { params });
    return res.data;
  },
  getById: async (id: string) => {
    const res = await apiClient.get<{ success: boolean; data: Resume }>(
      `/resumes/${id}`
    );
    return res.data.data;
  },
  create: async (payload: {
    title: string;
    summary: string;
    skills: string[];
    experiences: ResumeExperience[];
    educations: ResumeEducation[];
    is_default: boolean;
  }) => {
    const res = await apiClient.post<{
      success: boolean;
      message: string;
      data: Resume;
    }>('/resumes', payload);
    return res.data;
  },
  update: async (
    id: string,
    payload: Partial<{
      title: string;
      summary: string;
      skills: string[];
      experiences: ResumeExperience[];
      educations: ResumeEducation[];
      is_default: boolean;
    }>
  ) => {
    const res = await apiClient.patch<{
      success: boolean;
      message: string;
      data: Resume;
    }>(`/resumes/${id}`, payload);
    return res.data;
  },
  remove: async (id: string) => {
    const res = await apiClient.delete<{ success: boolean; message: string }>(
      `/resumes/${id}`
    );
    return res.data;
  },
};

export const savedJobsApi = {
  list: async (params?: { page?: number; limit?: number }) => {
    const res = await apiClient.get<{
      success: boolean;
      data: SavedJob[];
      pagination: PaginationMeta;
    }>('/saved-jobs', { params });
    return res.data;
  },
  save: async (job_id: string) => {
    const res = await apiClient.post<{
      success: boolean;
      message: string;
      data: SavedJob;
    }>('/saved-jobs', { job_id });
    return res.data;
  },
  unsave: async (jobId: string) => {
    const res = await apiClient.delete<{ success: boolean; message: string }>(
      `/saved-jobs/${jobId}`
    );
    return res.data;
  },
};

export const applicationsApi = {
  apply: async (payload: {
    job_id: string;
    resume_id: string;
    cover_letter?: string;
  }) => {
    const res = await apiClient.post<{
      success: boolean;
      message: string;
      data: Application;
    }>('/applications', payload);
    return res.data;
  },
  list: async (params?: {
    page?: number;
    limit?: number;
    job_id?: string;
    status?: string;
    company_id?: string;
  }) => {
    const res = await apiClient.get<{
      success: boolean;
      data: Application[];
      pagination: PaginationMeta;
    }>('/applications', { params });
    return res.data;
  },
  getById: async (id: string) => {
    const res = await apiClient.get<{ success: boolean; data: Application }>(
      `/applications/${id}`
    );
    return res.data.data;
  },
  hire: async (id: string, note?: string) => {
    const res = await apiClient.patch<{
      success: boolean;
      message: string;
      data: { application: Application; auto_closed: boolean };
    }>(`/applications/${id}/hire`, note ? { note } : {});
    return res.data;
  },
};

export const interviewsApi = {
  schedule: async (payload: {
    application_id: string;
    interview_date: string;
    time_slot: string;
    mode: InterviewMode;
    location_or_link?: string;
    notes?: string;
  }) => {
    const res = await apiClient.post<{
      success: boolean;
      message: string;
      data: Interview;
    }>('/interviews', payload);
    return res.data;
  },
  list: async (params?: {
    page?: number;
    limit?: number;
    company_id?: string;
    job_id?: string;
    application_id?: string;
    status?: string;
  }) => {
    const res = await apiClient.get<{
      success: boolean;
      data: Interview[];
      pagination: PaginationMeta;
    }>('/interviews', { params });
    return res.data;
  },
  updateStatus: async (
    id: string,
    payload: {
      status: 'COMPLETED' | 'CANCELLED';
      result?: InterviewResult;
      notes?: string;
    }
  ) => {
    const res = await apiClient.patch<{
      success: boolean;
      message: string;
      data: Interview;
    }>(`/interviews/${id}/status`, payload);
    return res.data;
  },
};

export const analyticsApi = {
  funnel: async (params?: { page?: number; limit?: number; company_id?: string; job_id?: string }) => {
    const res = await apiClient.get<{
      success: boolean;
      data: FunnelItem[];
      pagination: PaginationMeta;
    }>('/analytics/recruitment-funnel', { params });
    return res.data;
  },
  hotSkills: async (params?: { limit?: number }) => {
    const res = await apiClient.get<{
      success: boolean;
      data: HotSkillItem[];
    }>('/analytics/hot-skills', { params });
    return res.data.data;
  },
};
