import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { idParamSchema } from '../../utils/pagination';
import * as interviewController from './interview.controller';
import {
  createInterviewBodySchema,
  listInterviewsQuerySchema,
  updateInterviewStatusBodySchema,
} from './interview.schema';

const router = Router();

router.post(
  '/',
  authenticate,
  authorizeRoles('HR'),
  validate({ body: createInterviewBodySchema }),
  interviewController.scheduleInterview
);

router.get(
  '/',
  authenticate,
  validate({ query: listInterviewsQuerySchema }),
  interviewController.listInterviews
);

router.patch(
  '/:id/status',
  authenticate,
  authorizeRoles('HR', 'ADMIN'),
  validate({ params: idParamSchema, body: updateInterviewStatusBodySchema }),
  interviewController.updateInterviewStatus
);

export default router;
