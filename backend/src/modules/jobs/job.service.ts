import { FilterQuery, Types } from 'mongoose';
import { assertCompanyOwnership } from '../../middlewares/auth.middleware';
import { CompanyModel } from '../../models/company.model';
import { IJobDocument, JobModel } from '../../models/job.model';
import { AuthUser } from '../../types/express';
import { AppError } from '../../utils/app-error';
import { normalizeVietnamese } from '../../utils/normalize';
import { buildPaginationMeta } from '../../utils/pagination';
import { CreateJobInput, ListJobsQuery, UpdateJobInput } from './job.schema';

function buildJobSearchNormalized(params: {
  title: string;
  description?: string;
  companyName: string;
  skills: string[];
  city: string;
}): string {
  return normalizeVietnamese(
    [params.title, params.description ?? '', params.companyName, ...params.skills, params.city]
      .filter(Boolean)
      .join(' ')
  );
}

export async function createJob(input: CreateJobInput, requester: AuthUser) {
  if (!requester.company_id) {
    throw new AppError(
      'Tài khoản HR chưa thuộc doanh nghiệp nào nên không thể đăng tin',
      403,
      'COMPANY_REQUIRED'
    );
  }

  const company = await CompanyModel.findById(requester.company_id).lean();
  if (!company) {
    throw new AppError('Không tìm thấy hồ sơ doanh nghiệp của HR', 404, 'COMPANY_NOT_FOUND');
  }

  if (company.verified_status !== 'VERIFIED') {
    throw new AppError(
      'Doanh nghiệp chưa được ADMIN xác thực (VERIFIED) nên chưa thể đăng tin tuyển dụng',
      403,
      'COMPANY_NOT_VERIFIED'
    );
  }

  const searchNormalized = buildJobSearchNormalized({
    title: input.title,
    description: input.description,
    companyName: company.name,
    skills: input.skills,
    city: input.location.city,
  });

  const created = await JobModel.create({
    title: input.title,
    description: input.description,
    search_normalized: searchNormalized,
    company_snapshot: {
      company_id: company._id,
      name: company.name,
      logo_url: company.logo_url || '',
      city: company.city || '',
    },
    skills: input.skills,
    salary_range: input.salary_range,
    location: input.location,
    work_mode: input.work_mode,
    hiring_quota: input.hiring_quota,
    max_applications: input.max_applications,
    applied_count: 0,
    hired_count: 0,
    deadline: input.deadline,
    status: input.status,
    created_by: new Types.ObjectId(requester.id),
  });

  return created;
}

export async function listJobs(query: ListJobsQuery) {
  const filter: FilterQuery<IJobDocument> = {};
  if (query.status) filter.status = query.status;
  if (query.city) filter['location.city'] = query.city;
  if (query.work_mode) filter.work_mode = query.work_mode;
  if (query.company_id) {
    filter['company_snapshot.company_id'] = new Types.ObjectId(query.company_id);
  }

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    JobModel.find(filter)
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    JobModel.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, query.page, query.limit),
  };
}

export async function getJobById(jobId: string) {
  const job = await JobModel.findById(jobId).lean();
  if (!job) {
    throw new AppError('Không tìm thấy tin tuyển dụng', 404, 'JOB_NOT_FOUND');
  }
  return job;
}

export async function updateJob(
  jobId: string,
  input: UpdateJobInput,
  requester: AuthUser
) {
  const job = await JobModel.findById(jobId);
  if (!job) {
    throw new AppError('Không tìm thấy tin tuyển dụng', 404, 'JOB_NOT_FOUND');
  }

  assertCompanyOwnership(requester, job.company_snapshot.company_id);

  if (input.title !== undefined) job.title = input.title;
  if (input.description !== undefined) job.description = input.description;
  if (input.skills !== undefined) job.skills = input.skills;
  if (input.salary_range !== undefined) job.salary_range = input.salary_range;
  if (input.location !== undefined) job.location = input.location;
  if (input.work_mode !== undefined) job.work_mode = input.work_mode;
  if (input.hiring_quota !== undefined) job.hiring_quota = input.hiring_quota;
  if (input.max_applications !== undefined) job.max_applications = input.max_applications;
  if (input.deadline !== undefined) job.deadline = input.deadline;
  if (input.status !== undefined) job.status = input.status;

  if (
    input.title !== undefined ||
    input.description !== undefined ||
    input.skills !== undefined ||
    input.location !== undefined
  ) {
    job.search_normalized = buildJobSearchNormalized({
      title: job.title,
      description: job.description,
      companyName: job.company_snapshot.name,
      skills: job.skills,
      city: job.location.city,
    });
  }

  await job.save();
  return job;
}

export async function deleteJob(jobId: string, requester: AuthUser) {
  const job = await JobModel.findById(jobId);
  if (!job) {
    throw new AppError('Không tìm thấy tin tuyển dụng', 404, 'JOB_NOT_FOUND');
  }

  assertCompanyOwnership(requester, job.company_snapshot.company_id);

  await job.deleteOne();
  return { _id: job._id.toString() };
}
