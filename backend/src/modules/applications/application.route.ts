import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { idParamSchema } from '../../utils/pagination';
import * as applicationController from './application.controller';
import {
  applyJobBodySchema,
  hireApplicationBodySchema,
  listApplicationsQuerySchema,
  updateApplicationStatusBodySchema,
} from './application.schema';

const router = Router();

router.post(
  '/',
  authenticate,
  authorizeRoles('CANDIDATE'),
  validate({ body: applyJobBodySchema }),
  applicationController.applyToJob
);

router.get(
  '/',
  authenticate,
  validate({ query: listApplicationsQuerySchema }),
  applicationController.listApplications
);

router.get(
  '/:id',
  authenticate,
  validate({ params: idParamSchema }),
  applicationController.getApplicationById
);

router.patch(
  '/:id/status',
  authenticate,
  authorizeRoles('HR', 'CANDIDATE'),
  validate({ params: idParamSchema, body: updateApplicationStatusBodySchema }),
  applicationController.updateApplicationStatus
);

router.patch(
  '/:id/hire',
  authenticate,
  authorizeRoles('HR'),
  validate({ params: idParamSchema, body: hireApplicationBodySchema }),
  applicationController.hireApplication
);

export default router;
