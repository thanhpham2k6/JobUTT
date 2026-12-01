import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { idParamSchema } from '../../utils/pagination';
import * as jobController from './job.controller';
import { createJobBodySchema, listJobsQuerySchema, updateJobBodySchema } from './job.schema';

const router = Router();

router.get('/', validate({ query: listJobsQuerySchema }), jobController.listJobs);

router.get('/:id', validate({ params: idParamSchema }), jobController.getJobById);

router.post(
  '/',
  authenticate,
  authorizeRoles('HR'),
  validate({ body: createJobBodySchema }),
  jobController.createJob
);

router.patch(
  '/:id',
  authenticate,
  authorizeRoles('HR'),
  validate({ params: idParamSchema, body: updateJobBodySchema }),
  jobController.updateJob
);

router.delete(
  '/:id',
  authenticate,
  authorizeRoles('HR', 'ADMIN'),
  validate({ params: idParamSchema }),
  jobController.deleteJob
);

export default router;
