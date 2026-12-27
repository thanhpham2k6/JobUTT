import { z } from 'zod';
import {
  INTERVIEW_MODES,
  INTERVIEW_STATUSES,
} from '../../models/interview.model';
import { objectIdSchema, paginationQuerySchema } from '../../utils/pagination';
import { interviewDay, normalizeTimeSlot } from './slot';

export const createInterviewBodySchema = z.object({
  application_id: objectIdSchema,
  interviewer_id: objectIdSchema.optional(),
  // Ngày lịch độc lập với giờ. Lưu một giá trị UTC 00:00 duy nhất cho mỗi ngày.
  interview_date: z.union([z.string().date(), z.string().datetime({ offset: true })])
    .transform((value, ctx) => {
      const date = interviewDay(value);
      if (date) return date;
      ctx.addIssue({ code: 'custom', message: 'Ngày phỏng vấn không hợp lệ' });
      return z.NEVER;
    }),
  time_slot: z.string().trim().max(40).transform((value, ctx) => {
    const slot = normalizeTimeSlot(value);
    if (slot) return slot;
    ctx.addIssue({ code: 'custom', message: 'Ca phải có dạng 09:00-10:00, giờ kết thúc sau giờ bắt đầu' });
    return z.NEVER;
  }),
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

const notes = z.string().trim().max(2000).optional();
export const updateInterviewStatusBodySchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('COMPLETED'), result: z.enum(['PASS', 'FAIL']), notes }),
  z.object({ status: z.literal('CANCELLED'), result: z.literal('PENDING').optional(), notes }),
]);

export type CreateInterviewInput = z.infer<typeof createInterviewBodySchema>;
export type ListInterviewsQuery = z.infer<typeof listInterviewsQuerySchema>;
export type UpdateInterviewStatusInput = z.infer<typeof updateInterviewStatusBodySchema>;
