import { RequestHandler, Router } from 'express';
import { authenticate, authorizeRoles } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { idParamSchema } from '../../utils/pagination';
import * as jobController from './job.controller';
import {
  createJobBodySchema,
  listJobsQuerySchema,
  searchJobsQuerySchema,
  updateJobBodySchema,
} from './job.schema';

const router = Router();

const optionalAuth: RequestHandler = (req, res, next) =>
  req.headers.authorization ? authenticate(req, res, next) : next();

router.get('/', optionalAuth, validate({ query: listJobsQuerySchema }), jobController.listJobs);

// BẮT BUỘC đặt /search trước /:id để tránh Express khớp "search" vào param :id
router.get('/search', validate({ query: searchJobsQuerySchema }), jobController.searchJobs);

router.get('/:id', optionalAuth, validate({ params: idParamSchema }), jobController.getJobById);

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
