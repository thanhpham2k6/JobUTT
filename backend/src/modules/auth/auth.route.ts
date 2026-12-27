import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware';
import { createRateLimiter } from '../../middlewares/rate-limit.middleware';
import { validate } from '../../middlewares/validate.middleware';
import * as authController from './auth.controller';
import {
  loginBodySchema,
  registerBodySchema,
  resendVerificationBodySchema,
  verifyEmailTokenSchema,
} from './auth.schema';

const router = Router();
const authRateLimit = createRateLimiter({ windowMs: 60_000, max: 30, keyPrefix: 'auth' });
const resendRateLimit = createRateLimiter({ windowMs: 60_000, max: 10, keyPrefix: 'auth-resend' });

router.post('/register', authRateLimit, validate({ body: registerBodySchema }), authController.register);
router.post('/login', authRateLimit, validate({ body: loginBodySchema }), authController.login);
router.get('/me', authenticate, authController.me);
router.get('/verify-email', authRateLimit, validate({ query: verifyEmailTokenSchema }), authController.verifyEmail);
router.post('/verify-email', authRateLimit, validate({ body: verifyEmailTokenSchema }), authController.verifyEmail);
router.post(
  '/resend-verification',
  resendRateLimit,
  validate({ body: resendVerificationBodySchema }),
  authController.resendVerification
);

export default router;
