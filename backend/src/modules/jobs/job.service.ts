import { FilterQuery, PipelineStage, Types } from 'mongoose';
import { assertCompanyOwnership } from '../../middlewares/auth.middleware';
import { CompanyModel } from '../../models/company.model';
import { IJob, IJobDocument, JobModel } from '../../models/job.model';
import { AuthUser } from '../../types/express';
import { AppError } from '../../utils/app-error';
import { escapeRegex, normalizeVietnamese } from '../../utils/normalize';
import { buildPaginationMeta } from '../../utils/pagination';

// Các từ chức danh/giới từ tiếng Việt có tần suất rất cao trên toàn tập tin tuyển dụng.
// Khi truy vấn nhiều từ, chỉ đưa các từ khóa đặc trưng vào $text để tránh TEXT_OR quét diện rộng,
// đồng thời vẫn kiểm tra đủ mọi token trên tập ứng viên nhỏ đã được Text Index thu gọn.
const VN_COMMON_TITLE_STOPWORDS = new Set([
  'ky',
  'su',
  'lap',
  'trinh',
  'vien',
  'chuyen',
  'nhan',
  'quan',
  'tri',
  'he',
  'thong',
  'phan',
  'mem',
  'du',
  'lieu',
  'cong',
  'ty',
  'va',
  'tai',
  'cho',
  'cua',
  'co',
  'so',
  'tuyen',
  'dung',
]);
import {
  CreateJobInput,
  ListJobsQuery,
  SearchJobsQuery,
  UpdateJobInput,
} from './job.schema';

const SALARY_BUCKET_LABELS: Record<string, string> = {
  '0': '< 15 triệu',
  '15000000': '15 - 30 triệu',
  '30000000': '30 - 50 triệu',
  '50000000+': '>= 50 triệu',
};

interface JobSearchFacetResult {
  results: Array<IJob & { _id: Types.ObjectId }>;
  total_count: Array<{ total: number }>;
  by_city: Array<{ city: string; count: number }>;
  by_work_mode: Array<{ work_mode: string; count: number }>;
  by_salary_bucket: Array<{ _id: number | string; count: number }>;
  by_skills: Array<{ skill: string; count: number }>;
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

  // Mongoose pre('save') hook trên JobModel tự chuẩn hóa skills[] & sinh search_normalized
  const created = await JobModel.create({
    title: input.title,
    description: input.description,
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

export interface BuildSearchPipelineOptions {
  useTextIndex?: boolean;
}

export function buildSearchJobsPipeline(
  query: SearchJobsQuery,
  options: BuildSearchPipelineOptions = {}
): PipelineStage[] {
  const useTextIndex = options.useTextIndex ?? true;
  const matchStage: Record<string, unknown> = {
    status: query.status,
  };
  const extraAnd: Record<string, unknown>[] = [];

  if (query.q) {
    const normalizedQuery = normalizeVietnamese(query.q);
    const tokens = normalizedQuery
      .split(' ')
      .map((t) => t.replace(/"/g, '').trim())
      .filter(Boolean);

    if (tokens.length > 0) {
      if (useTextIndex) {
        const selective = tokens.filter((t) => !VN_COMMON_TITLE_STOPWORDS.has(t));
        const textProbeTokens = selective.length > 0 ? selective : tokens;
        // Tận dụng trực tiếp Text Index idx_jobs_text_search (TEXT_MATCH / IXSCAN)
        matchStage.$text = {
          $search: textProbeTokens.map((t) => `"${t}"`).join(' '),
        };
        // Xác minh đủ mọi token (kể cả từ chức danh đã bỏ khỏi probe) trên tập ứng viên nhỏ
        if (tokens.length > textProbeTokens.length) {
          for (const token of tokens) {
            if (!textProbeTokens.includes(token)) {
              extraAnd.push({
                search_normalized: { $regex: escapeRegex(token) },
              });
            }
          }
        }
      } else {
        for (const token of tokens) {
          extraAnd.push({
            search_normalized: { $regex: escapeRegex(token), $options: 'i' },
          });
        }
      }
    }
  }

  if (query.city) {
    matchStage['location.city'] = useTextIndex
      ? query.city.trim()
      : { $regex: `^${escapeRegex(query.city.trim())}$`, $options: 'i' };
  }

  if (query.work_mode) {
    matchStage.work_mode = query.work_mode;
  }

  if (query.skill) {
    const skillTokens = query.skill
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (skillTokens.length === 1) {
      matchStage.skills = useTextIndex
        ? skillTokens[0]
        : { $regex: `^${escapeRegex(skillTokens[0])}$`, $options: 'i' };
    } else if (skillTokens.length > 1) {
      matchStage.skills = useTextIndex
        ? { $all: skillTokens }
        : { $all: skillTokens.map((s) => new RegExp(`^${escapeRegex(s)}$`, 'i')) };
    }
  }

  if (query.salary_min !== undefined) {
    matchStage['salary_range.max'] = { $gte: query.salary_min };
  }

  if (query.salary_max !== undefined) {
    matchStage['salary_range.min'] = { $lte: query.salary_max };
  }

  if (extraAnd.length > 0) {
    matchStage.$and = extraAnd;
  }

  const skip = (query.page - 1) * query.limit;

  return [
    // Bước 1: Đặt $match ở ngay đầu pipeline để tận dụng Index & thu gọn tập dữ liệu trước khi $facet
    { $match: matchStage },
    // Bước 2: $facet trả về đồng thời 5 nhánh thống kê + kết quả phân trang trong 1 truy vấn
    {
      $facet: {
        results: [
          { $sort: { created_at: -1 } },
          { $skip: skip },
          { $limit: query.limit },
        ],
        total_count: [{ $count: 'total' }],
        by_city: [
          { $sortByCount: '$location.city' },
          { $project: { _id: 0, city: '$_id', count: 1 } },
        ],
        by_work_mode: [
          { $sortByCount: '$work_mode' },
          { $project: { _id: 0, work_mode: '$_id', count: 1 } },
        ],
        by_salary_bucket: [
          {
            $bucket: {
              groupBy: '$salary_range.max',
              boundaries: [0, 15000000, 30000000, 50000000],
              default: '50000000+',
              output: { count: { $sum: 1 } },
            },
          },
        ],
        by_skills: [
          { $unwind: '$skills' },
          { $sortByCount: '$skills' },
          { $limit: 15 },
          { $project: { _id: 0, skill: '$_id', count: 1 } },
        ],
      },
    },
  ];
}

export async function searchJobs(query: SearchJobsQuery) {
  const pipeline = buildSearchJobsPipeline(query);

  const [facetDoc] = await JobModel.aggregate<JobSearchFacetResult>(pipeline);
  const total = facetDoc?.total_count?.[0]?.total ?? 0;

  return {
    results: {
      items: facetDoc?.results ?? [],
      total,
    },
    by_city: facetDoc?.by_city ?? [],
    by_work_mode: facetDoc?.by_work_mode ?? [],
    by_salary_bucket: (facetDoc?.by_salary_bucket ?? []).map((b) => ({
      bucket: b._id,
      label: SALARY_BUCKET_LABELS[String(b._id)] ?? String(b._id),
      count: b.count,
    })),
    by_skills: facetDoc?.by_skills ?? [],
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

  // Mongoose pre('save') hook tự chuẩn hóa skills[] & cập nhật lại search_normalized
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
