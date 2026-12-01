import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from '../../utils/pagination';

export const saveJobBodySchema = z.object({
  job_id: objectIdSchema,
});

export const savedJobIdParamSchema = z.object({
  jobId: objectIdSchema,
});

export const listSavedJobsQuerySchema = paginationQuerySchema;

export type SaveJobInput = z.infer<typeof saveJobBodySchema>;
export type ListSavedJobsQuery = z.infer<typeof listSavedJobsQuerySchema>;
