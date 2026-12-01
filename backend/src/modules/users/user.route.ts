import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { idParamSchema } from '../../utils/pagination';
import * as userController from './user.controller';
import { listUsersQuerySchema, updateUserStatusBodySchema } from './user.schema';

const router = Router();

router.get(
  '/',
  authenticate,
  authorizeRoles('ADMIN'),
  validate({ query: listUsersQuerySchema }),
  userController.listUsers
);

router.get(
  '/:id',
  authenticate,
  validate({ params: idParamSchema }),
  userController.getUserById
);

router.patch(
  '/:id/status',
  authenticate,
  authorizeRoles('ADMIN'),
  validate({ params: idParamSchema, body: updateUserStatusBodySchema }),
  userController.updateUserStatus
);

export default router;
