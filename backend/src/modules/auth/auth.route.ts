import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import * as authController from './auth.controller';
import { loginBodySchema, registerBodySchema } from './auth.schema';

const router = Router();

router.post('/register', validate({ body: registerBodySchema }), authController.register);
router.post('/login', validate({ body: loginBodySchema }), authController.login);
router.get('/me', authenticate, authController.me);

export default router;
