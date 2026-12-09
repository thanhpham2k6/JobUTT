import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import * as analyticsController from './analytics.controller';
import { hotSkillsQuerySchema, recruitmentFunnelQuerySchema } from './analytics.schema';

const router = Router();

router.get(
  '/recruitment-funnel',
  authenticate,
  authorizeRoles('HR', 'ADMIN'),
  validate({ query: recruitmentFunnelQuerySchema }),
  analyticsController.getRecruitmentFunnel
);

router.get(
  '/hot-skills',
  validate({ query: hotSkillsQuerySchema }),
  analyticsController.getHotSkills
);

export default router;
