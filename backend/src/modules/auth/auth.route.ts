import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import * as authController from './auth.controller';
import {
  loginBodySchema,
  registerBodySchema,
  resendVerificationBodySchema,
  verifyEmailTokenSchema,
} from './auth.schema';

const router = Router();

router.post('/register', validate({ body: registerBodySchema }), authController.register);
router.post('/login', validate({ body: loginBodySchema }), authController.login);
router.get('/me', authenticate, authController.me);
router.get('/verify-email', validate({ query: verifyEmailTokenSchema }), authController.verifyEmail);
router.post('/verify-email', validate({ body: verifyEmailTokenSchema }), authController.verifyEmail);
router.post(
  '/resend-verification',
  validate({ body: resendVerificationBodySchema }),
  authController.resendVerification
);

export default router;
