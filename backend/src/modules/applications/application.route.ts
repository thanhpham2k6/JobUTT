import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { idParamSchema } from '../../utils/pagination';
import * as applicationController from './application.controller';
import { listApplicationsQuerySchema } from './application.schema';

const router = Router();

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

export default router;
