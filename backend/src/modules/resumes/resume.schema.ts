import { z } from 'zod';
import { paginationQuerySchema } from '../../utils/pagination';

const validRange = ({ from, to }: { from: Date; to: Date | null }) => !to || to >= from;
const invalidRange = { path: ['to'], message: 'Ngày kết thúc không thể trước ngày bắt đầu' };

const experienceItemSchema = z.object({
  company: z.string().trim().min(1, 'Tên công ty là bắt buộc').max(200),
  position: z.string().trim().min(1, 'Vị trí công việc là bắt buộc').max(200),
  from: z.coerce.date(),
  to: z.coerce.date().nullable().default(null),
  description: z.string().trim().max(2000).default(''),
}).refine(validRange, invalidRange);

const educationItemSchema = z.object({
  school: z.string().trim().min(1, 'Tên trường là bắt buộc').max(200),
  major: z.string().trim().min(1, 'Chuyên ngành là bắt buộc').max(200),
  from: z.coerce.date(),
  to: z.coerce.date().nullable().default(null),
  gpa: z.number().min(0).max(4).nullable().default(null),
}).refine(validRange, invalidRange);

export const createResumeBodySchema = z.object({
  title: z.string().trim().min(2, 'Tiêu đề CV tối thiểu 2 ký tự').max(200),
  summary: z.string().trim().max(2000).default(''),
  skills: z.array(z.string().trim().min(1)).default([]),
  experiences: z.array(experienceItemSchema).default([]),
  educations: z.array(educationItemSchema).default([]),
  is_default: z.boolean().default(false),
});

export const updateResumeBodySchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    summary: z.string().trim().max(2000).optional(),
    skills: z.array(z.string().trim().min(1)).optional(),
    experiences: z.array(experienceItemSchema).optional(),
    educations: z.array(educationItemSchema).optional(),
    is_default: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Cần cung cấp ít nhất một trường để cập nhật',
  });

export const listMyResumesQuerySchema = paginationQuerySchema;

export type CreateResumeInput = z.infer<typeof createResumeBodySchema>;
export type UpdateResumeInput = z.infer<typeof updateResumeBodySchema>;
export type ListMyResumesQuery = z.infer<typeof listMyResumesQuerySchema>;
