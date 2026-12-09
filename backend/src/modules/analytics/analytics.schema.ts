import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from '../../utils/pagination';

export const recruitmentFunnelQuerySchema = paginationQuerySchema.extend({
  company_id: objectIdSchema.optional(),
  job_id: objectIdSchema.optional(),
});

export const hotSkillsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type RecruitmentFunnelQuery = z.infer<typeof recruitmentFunnelQuerySchema>;
export type HotSkillsQuery = z.infer<typeof hotSkillsQuerySchema>;
