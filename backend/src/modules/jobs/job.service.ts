import { FilterQuery, PipelineStage, Types } from 'mongoose';
import { assertCompanyOwnership } from '../../middlewares/auth.middleware';
import { CompanyModel } from '../../models/company.model';
import { InterviewModel } from '../../models/interview.model';
import { IJob, IJobDocument, JobModel } from '../../models/job.model';
import { AuthUser } from '../../types/express';
import { AppError } from '../../utils/app-error';
import { escapeRegex, normalizeVietnamese } from '../../utils/normalize';
import { runInTransaction } from '../../utils/transaction';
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
  '30000000+': '>= 30 triệu',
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

  return runInTransaction(async (session) => {
    // Khóa bản ghi cha để việc đăng tin không lấy tên cũ khi HR đang đổi tên.
    const company = await CompanyModel.findByIdAndUpdate(
      requester.company_id, { $inc: { __v: 1 } },
      { new: true, session, timestamps: false }
    ).lean();
    if (!company) {
      throw new AppError('Không tìm thấy hồ sơ doanh nghiệp của HR', 404, 'COMPANY_NOT_FOUND');
    }

    if (company.verified_status !== 'VERIFIED') {
      throw new AppError(
        'Doanh nghiệp đang chờ quản trị viên phê duyệt nên chưa thể đăng tin tuyển dụng',
        403,
        'COMPANY_NOT_VERIFIED'
      );
    }

    // Mongoose pre('save') hook trên JobModel tự chuẩn hóa skills[] & sinh search_normalized
    if (input.status === 'OPEN' && input.deadline.getTime() <= Date.now()) {
      throw new AppError('Hạn nộp hồ sơ phải ở tương lai', 400, 'INVALID_DEADLINE');
    }
    const created = new JobModel({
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

    return created.save({ session });
  });
}

function canManageJobs(requester?: AuthUser, companyId?: string): boolean {
  return requester?.role === 'ADMIN' ||
    (requester?.role === 'HR' && !!companyId && requester.company_id === companyId);
}

export async function listJobs(query: ListJobsQuery, requester?: AuthUser) {
  const filter: FilterQuery<IJobDocument> = { archived_at: null };
  if (canManageJobs(requester, query.company_id)) {
    if (query.status) filter.status = query.status;
  } else {
    if (query.status === 'DRAFT') throw new AppError('Không có quyền xem tin nháp', 403, 'FORBIDDEN');
    filter.status = query.status ?? { $ne: 'DRAFT' };
  }
  if (!canManageJobs(requester, query.company_id) && query.status === 'OPEN') {
    Object.assign(filter, receivingApplications());
  }
  if (query.city) filter['location.city'] = query.city;
  if (query.work_mode) filter.work_mode = query.work_mode;
  if (query.company_id) {
    filter['company_snapshot.company_id'] = new Types.ObjectId(query.company_id);
  }

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    JobModel.find(filter)
      .sort({ created_at: -1, _id: -1 })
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

function receivingApplications() {
  return {
    deadline: { $gt: new Date() },
    $expr: { $and: [
      { $lt: ['$applied_count', '$max_applications'] },
      { $lt: ['$hired_count', '$hiring_quota'] },
    ] },
  };
}

export interface BuildSearchPipelineOptions {
  useTextIndex?: boolean;
  /** Danh sách skill đã ánh xạ chữ hoa/thường theo khóa index để giữ IXSCAN. */
  resolvedSkillGroups?: string[][];
}

export function buildSearchJobsPipeline(
  query: SearchJobsQuery,
  options: BuildSearchPipelineOptions = {}
): PipelineStage[] {
  const useTextIndex = options.useTextIndex ?? true;
  const matchStage: Record<string, unknown> = {
    status: query.status,
    archived_at: null,
  };
  if (query.status === 'OPEN') {
    Object.assign(matchStage, receivingApplications());
  }
  const extraAnd: Record<string, unknown>[] = [];

  if (query.q) {
    const normalizedQuery = normalizeVietnamese(query.q);
    const tokens = normalizedQuery
      .split(' ')
      .map((t) => t.replace(/"/g, '').trim())
      .filter(Boolean);

    if (tokens.length === 0) {
      matchStage._id = { $in: [] };
    } else if (tokens.length > 0) {
      if (useTextIndex) {
        const selective = tokens.filter((t) => !VN_COMMON_TITLE_STOPWORDS.has(t));
        const textProbeTokens = selective.length > 0 ? selective : tokens;
        // Tận dụng trực tiếp Text Index idx_jobs_text_search (TEXT_MATCH / IXSCAN)
        matchStage.$text = {
          $search: textProbeTokens.map((t) => `"${t}"`).join(' '),
        };
        // Xác minh đủ mọi token (kể cả từ chức danh đã bỏ khỏi probe) theo ranh giới từ
        if (tokens.length > textProbeTokens.length) {
          for (const token of tokens) {
            if (!textProbeTokens.includes(token)) {
              extraAnd.push({
                search_normalized: {
                  $regex: `(^|[^a-z0-9])${escapeRegex(token)}([^a-z0-9]|$)`,
                },
              });
            }
          }
        }
      } else {
        for (const token of tokens) {
          extraAnd.push({
            search_normalized: {
              $regex: `(^|[^a-z0-9])${escapeRegex(token)}([^a-z0-9]|$)`,
              $options: 'i',
            },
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
    if (useTextIndex && options.resolvedSkillGroups && options.resolvedSkillGroups.length > 0) {
      const groups = options.resolvedSkillGroups;
      if (groups.some((g) => g.length === 0)) {
        matchStage._id = { $in: [] };
      } else if (groups.length === 1) {
        matchStage.skills = groups[0].length === 1 ? groups[0][0] : { $in: groups[0] };
      } else {
        for (const group of groups) {
          extraAnd.push({ skills: group.length === 1 ? group[0] : { $in: group } });
        }
      }
    } else if (skillTokens.length === 1) {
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
  // Các nhánh gợi ý dùng chung điều kiện bắt buộc, bỏ riêng bộ lọc đang đếm.
  const filters: Record<string, unknown> = {};
  if (query.disjunctive) {
    for (const key of ['location.city', 'work_mode', 'salary_range.min', 'salary_range.max']) {
      if (key in matchStage) {
        filters[key] = matchStage[key];
        delete matchStage[key];
      }
    }
  }
  function matchExcept(...ignored: string[]): PipelineStage.Match[] {
    const keep = Object.entries(filters).filter(([key]) => !ignored.includes(key));
    return keep.length ? [{ $match: Object.fromEntries(keep) }] : [];
  }
  const salaryBands: [number | string, number, number?][] = [
    [0, 0, 15_000_000], [15_000_000, 15_000_000, 30_000_000],
    [30_000_000, 30_000_000, 50_000_000], ['50000000+', 50_000_000],
  ];
  if (query.disjunctive) salaryBands.push(['30000000+', 30_000_000]);

  return [
    // Bước 1: Đặt $match ở ngay đầu pipeline để tận dụng Index & thu gọn tập dữ liệu trước khi $facet
    { $match: matchStage },
    // Bước 2: $facet trả về đồng thời 5 nhánh thống kê + kết quả phân trang trong 1 truy vấn
    {
      $facet: {
        results: [
          ...matchExcept(),
          { $sort: { created_at: -1, _id: -1 } },
          { $skip: skip },
          { $limit: query.limit },
        ],
        total_count: [...matchExcept(), { $count: 'total' }],
        by_city: [
          ...matchExcept('location.city'),
          { $sortByCount: '$location.city' },
          { $project: { _id: 0, city: '$_id', count: 1 } },
        ],
        by_work_mode: [
          ...matchExcept('work_mode'),
          { $sortByCount: '$work_mode' },
          { $project: { _id: 0, work_mode: '$_id', count: 1 } },
        ],
        by_salary_bucket: [
          ...matchExcept('salary_range.min', 'salary_range.max'),
          { $project: { bands: salaryBands.map(([label, min, max]) => ({
            $cond: [
              { $and: [
                { $gte: ['$salary_range.max', min] },
                ...(max === undefined ? [] : [{ $lt: ['$salary_range.min', max] }]),
              ] },
              label, null,
            ],
          })) } },
          { $unwind: '$bands' },
          { $match: { bands: { $ne: null } } },
          { $group: { _id: '$bands', count: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ],
        by_skills: [
          ...matchExcept(),
          { $unwind: '$skills' },
          { $sortByCount: '$skills' },
          { $limit: 15 },
          { $project: { _id: 0, skill: '$_id', count: 1 } },
        ],
      },
    },
  ];
}

async function resolveCaseInsensitiveSkills(
  skillParam: string,
  status: SearchJobsQuery['status']
): Promise<string[][]> {
  const requested = skillParam
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (requested.length === 0) return [];
  // DISTINCT_SCAN trực tiếp trên khóa đầu idx_jobs_skills_status_created (~30-100 giá trị)
  const distinctSkills = (await JobModel.distinct('skills', {
    status,
    archived_at: null,
  })) as string[];
  const byLower = new Map<string, string[]>();
  for (const s of distinctSkills) {
    if (typeof s !== 'string') continue;
    const key = s.toLowerCase();
    const list = byLower.get(key) ?? [];
    list.push(s);
    byLower.set(key, list);
  }
  return requested.map((token) => byLower.get(token.toLowerCase()) ?? []);
}

export async function searchJobs(query: SearchJobsQuery) {
  const resolvedSkillGroups = query.skill
    ? await resolveCaseInsensitiveSkills(query.skill, query.status)
    : undefined;
  const pipeline = buildSearchJobsPipeline(query, { resolvedSkillGroups });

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

export async function getJobById(jobId: string, requester?: AuthUser) {
  const job = await JobModel.findOne({ _id: jobId, archived_at: null }).lean();
  if (!job || (job.status === 'DRAFT' && !canManageJobs(requester, String(job.company_snapshot.company_id)))) {
    throw new AppError('Không tìm thấy tin tuyển dụng', 404, 'JOB_NOT_FOUND');
  }
  return job;
}

export async function updateJob(
  jobId: string,
  input: UpdateJobInput,
  requester: AuthUser
) {
  return runInTransaction(async (session) => {
    const job = await JobModel.findOne({ _id: jobId, archived_at: null }).session(session);
    if (!job) throw new AppError('Không tìm thấy tin tuyển dụng', 404, 'JOB_NOT_FOUND');
    assertCompanyOwnership(requester, job.company_snapshot.company_id);

    const reopening = job.status !== 'OPEN' && input.status === 'OPEN';
    job.set(input);
    if (job.max_applications < job.hiring_quota) {
      throw new AppError(
        'Số lượng hồ sơ tối đa (max_applications) phải lớn hơn hoặc bằng chỉ tiêu tuyển (hiring_quota)',
        400,
        'INVALID_JOB_LIMIT'
      );
    }
    if (job.hiring_quota < job.hired_count || job.max_applications < job.applied_count) {
      throw new AppError('Chỉ tiêu không thể thấp hơn số đã tuyển hoặc số hồ sơ đã nhận', 409, 'INVALID_JOB_LIMIT');
    }
    if (job.status === 'OPEN') {
      if (job.hired_count >= job.hiring_quota || (reopening && job.applied_count >= job.max_applications)) {
        throw new AppError('Cần tăng chỉ tiêu trước khi mở lại tin', 409, 'JOB_LIMIT_REACHED');
      }
      if (job.deadline.getTime() <= Date.now()) {
        throw new AppError('Hạn nộp hồ sơ phải ở tương lai', 400, 'INVALID_DEADLINE');
      }
      // Cùng ghi vào công ty để tránh mở lại tin khi ADMIN đang từ chối.
      const verified = await CompanyModel.findOneAndUpdate({
        _id: job.company_snapshot.company_id, verified_status: 'VERIFIED',
      }, { $inc: { __v: 1 } }, { session, timestamps: false }).select('_id').lean();
      if (!verified) throw new AppError('Doanh nghiệp chưa được duyệt', 403, 'COMPANY_NOT_VERIFIED');
    }
    return job.save({ session });
  });
}

export async function deleteJob(jobId: string, requester: AuthUser) {
  return runInTransaction(async (session) => {
    const job = await JobModel.findOne({ _id: jobId, archived_at: null }).session(session);
    if (!job) throw new AppError('Không tìm thấy tin tuyển dụng', 404, 'JOB_NOT_FOUND');
    assertCompanyOwnership(requester, job.company_snapshot.company_id);

    // Giữ liên kết của đơn, phỏng vấn và tin đã lưu; đồng thời giải phóng các ca phỏng vấn đang chờ.
    await JobModel.updateOne(
      { _id: job._id },
      { $set: { archived_at: new Date(), status: 'CLOSED' } },
      { session }
    );
    await InterviewModel.updateMany(
      { job_id: job._id, status: 'SCHEDULED' },
      { $set: { status: 'CANCELLED', result: 'PENDING' } },
      { session }
    );
    return { _id: job._id.toString() };
  });
}
