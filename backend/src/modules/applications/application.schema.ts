import { z } from 'zod';
import { APPLICATION_STATUSES } from '../../models/application.model';
import { objectIdSchema, paginationQuerySchema } from '../../utils/pagination';

export const listApplicationsQuerySchema = paginationQuerySchema.extend({
  job_id: objectIdSchema.optional(),
  status: z.enum(APPLICATION_STATUSES).optional(),
  company_id: objectIdSchema.optional(),
});

export type ListApplicationsQuery = z.infer<typeof listApplicationsQuerySchema>;
