import { Router } from 'express';
import {
  changePasswordController,
  loginController,
  loginOptionsController,
  logoutAllController,
  logoutController,
  meController,
  refreshController,
} from '../controllers/auth.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { loginRateLimitMiddleware } from '../middlewares/rateLimit.middleware';
import { validate } from '../middlewares/validate.middleware';
import { changePasswordSchema, loginSchema } from '../validators/auth.validator';

const router = Router();

router.get('/login-options', loginOptionsController);
router.post('/login', loginRateLimitMiddleware, validate({ body: loginSchema }), loginController);
router.post('/refresh', refreshController);
router.post('/logout', logoutController);

router.get('/me', requireAuth, meController);
router.post('/logout-all', requireAuth, logoutAllController);
router.post(
  '/change-password',
  requireAuth,
  validate({ body: changePasswordSchema }),
  changePasswordController
);

export default router;
