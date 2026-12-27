import { z } from 'zod';
import { APPLICATION_STATUSES } from '../../models/application.model';
import { objectIdSchema, paginationQuerySchema } from '../../utils/pagination';

export const applyJobBodySchema = z.object({
  job_id: objectIdSchema,
  resume_id: objectIdSchema,
  cover_letter: z.string().trim().max(3000).default(''),
});

export const hireApplicationBodySchema = z.object({
  note: z.string().trim().max(1000).optional(),
});

export const updateApplicationStatusBodySchema = hireApplicationBodySchema.extend({
  status: z.enum(['SCREENING', 'OFFER', 'REJECTED', 'WITHDRAWN']),
});

export const listApplicationsQuerySchema = paginationQuerySchema.extend({
  job_id: objectIdSchema.optional(),
  status: z.enum(APPLICATION_STATUSES).optional(),
  company_id: objectIdSchema.optional(),
});

export type ApplyJobInput = z.infer<typeof applyJobBodySchema>;
export type HireApplicationInput = z.infer<typeof hireApplicationBodySchema>;
export type UpdateApplicationStatusInput = z.infer<typeof updateApplicationStatusBodySchema>;
export type ListApplicationsQuery = z.infer<typeof listApplicationsQuerySchema>;
