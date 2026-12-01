import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { idParamSchema } from '../../utils/pagination';
import * as resumeController from './resume.controller';
import {
  createResumeBodySchema,
  listMyResumesQuerySchema,
  updateResumeBodySchema,
} from './resume.schema';

const router = Router();

router.post(
  '/',
  authenticate,
  authorizeRoles('CANDIDATE'),
  validate({ body: createResumeBodySchema }),
  resumeController.createResume
);

router.get(
  '/me',
  authenticate,
  authorizeRoles('CANDIDATE'),
  validate({ query: listMyResumesQuerySchema }),
  resumeController.listMyResumes
);

router.get(
  '/:id',
  authenticate,
  authorizeRoles('CANDIDATE', 'ADMIN'),
  validate({ params: idParamSchema }),
  resumeController.getResumeById
);

router.patch(
  '/:id',
  authenticate,
  authorizeRoles('CANDIDATE'),
  validate({ params: idParamSchema, body: updateResumeBodySchema }),
  resumeController.updateResume
);

router.delete(
  '/:id',
  authenticate,
  authorizeRoles('CANDIDATE'),
  validate({ params: idParamSchema }),
  resumeController.deleteResume
);

export default router;
