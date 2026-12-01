import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import * as savedJobController from './saved-job.controller';
import {
  listSavedJobsQuerySchema,
  saveJobBodySchema,
  savedJobIdParamSchema,
} from './saved-job.schema';

const router = Router();

router.post(
  '/',
  authenticate,
  authorizeRoles('CANDIDATE'),
  validate({ body: saveJobBodySchema }),
  savedJobController.saveJob
);

router.get(
  '/',
  authenticate,
  authorizeRoles('CANDIDATE'),
  validate({ query: listSavedJobsQuerySchema }),
  savedJobController.listSavedJobs
);

router.delete(
  '/:jobId',
  authenticate,
  authorizeRoles('CANDIDATE'),
  validate({ params: savedJobIdParamSchema }),
  savedJobController.unsaveJob
);

export default router;
