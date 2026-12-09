import { z } from 'zod';
import {
  INTERVIEW_MODES,
  INTERVIEW_RESULTS,
  INTERVIEW_STATUSES,
} from '../../models/interview.model';
import { objectIdSchema, paginationQuerySchema } from '../../utils/pagination';

export const createInterviewBodySchema = z.object({
  application_id: objectIdSchema,
  interviewer_id: objectIdSchema.optional(),
  interview_date: z.coerce.date(),
  time_slot: z
    .string()
    .trim()
    .min(3, 'time_slot không hợp lệ (vd: 09:00-10:00)')
    .max(40),
  mode: z.enum(INTERVIEW_MODES),
  location_or_link: z.string().trim().max(500).default(''),
  notes: z.string().trim().max(2000).default(''),
});

export const listInterviewsQuerySchema = paginationQuerySchema.extend({
  company_id: objectIdSchema.optional(),
  job_id: objectIdSchema.optional(),
  application_id: objectIdSchema.optional(),
  status: z.enum(INTERVIEW_STATUSES).optional(),
});

export const updateInterviewStatusBodySchema = z.object({
  status: z.enum(['COMPLETED', 'CANCELLED'], {
    errorMap: () => ({ message: 'Trạng thái cập nhật chỉ được là COMPLETED hoặc CANCELLED' }),
  }),
  result: z.enum(INTERVIEW_RESULTS).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export type CreateInterviewInput = z.infer<typeof createInterviewBodySchema>;
export type ListInterviewsQuery = z.infer<typeof listInterviewsQuerySchema>;
export type UpdateInterviewStatusInput = z.infer<typeof updateInterviewStatusBodySchema>;
