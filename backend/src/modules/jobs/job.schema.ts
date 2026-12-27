import { z } from 'zod';
import { JOB_STATUSES, JOB_WORK_MODES } from '../../models/job.model';
import { objectIdSchema, paginationQuerySchema } from '../../utils/pagination';

const salaryRangeSchema = z
  .object({
    min: z.number().min(0, 'salary_range.min phải >= 0'),
    max: z.number().min(0, 'salary_range.max phải >= 0'),
    currency: z.string().trim().min(1).default('VND'),
  })
  .refine((s) => s.max >= s.min, {
    message: 'salary_range.max phải lớn hơn hoặc bằng salary_range.min',
    path: ['max'],
  });

const jobLocationSchema = z.object({
  city: z.string().trim().min(1, 'Thành phố là bắt buộc').max(100),
  address: z.string().trim().max(300).default(''),
});

export const createJobBodySchema = z
  .object({
    title: z.string().trim().min(3, 'Tiêu đề tin tối thiểu 3 ký tự').max(200),
    description: z.string().trim().max(5000).default(''),
    skills: z.array(z.string().trim().min(1)).max(15, 'Tối đa 15 kỹ năng').default([]),
    salary_range: salaryRangeSchema,
    location: jobLocationSchema,
    work_mode: z.enum(JOB_WORK_MODES),
    hiring_quota: z.number().int().min(1, 'hiring_quota phải >= 1'),
    max_applications: z.number().int().min(1, 'max_applications phải >= 1'),
    deadline: z.coerce.date(),
    status: z.enum(JOB_STATUSES).default('OPEN'),
  })
  .refine((d) => d.max_applications >= d.hiring_quota, {
    message: 'Số lượng hồ sơ tối đa (max_applications) phải lớn hơn hoặc bằng chỉ tiêu tuyển (hiring_quota)',
    path: ['max_applications'],
  });

export const updateJobBodySchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().max(5000).optional(),
    skills: z.array(z.string().trim().min(1)).max(15).optional(),
    salary_range: salaryRangeSchema.optional(),
    location: jobLocationSchema.optional(),
    work_mode: z.enum(JOB_WORK_MODES).optional(),
    hiring_quota: z.number().int().min(1).optional(),
    max_applications: z.number().int().min(1).optional(),
    deadline: z.coerce.date().optional(),
    status: z.enum(JOB_STATUSES).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Cần cung cấp ít nhất một trường để cập nhật',
  });

export const listJobsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(JOB_STATUSES).optional(),
  city: z.string().trim().min(1).optional(),
  work_mode: z.enum(JOB_WORK_MODES).optional(),
  company_id: objectIdSchema.optional(),
});

export const searchJobsQuerySchema = paginationQuerySchema
  .extend({
    q: z.string().trim().min(1).max(250).optional(),
    disjunctive: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
    city: z.string().trim().min(1).optional(),
    work_mode: z.enum(JOB_WORK_MODES).optional(),
    skill: z.string().trim().min(1).optional(),
    salary_min: z.coerce.number().min(0).optional(),
    salary_max: z.coerce.number().min(0).optional(),
    status: z.enum(['OPEN', 'CLOSED', 'EXPIRED']).default('OPEN'),
  })
  .refine(
    (q) =>
      q.salary_min === undefined ||
      q.salary_max === undefined ||
      q.salary_max >= q.salary_min,
    {
      message: 'salary_max phải lớn hơn hoặc bằng salary_min',
      path: ['salary_max'],
    }
  );

export type CreateJobInput = z.infer<typeof createJobBodySchema>;
export type UpdateJobInput = z.infer<typeof updateJobBodySchema>;
export type ListJobsQuery = z.infer<typeof listJobsQuerySchema>;
export type SearchJobsQuery = z.infer<typeof searchJobsQuerySchema>;
