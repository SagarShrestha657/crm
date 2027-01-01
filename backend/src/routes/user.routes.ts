import { Router } from 'express';
import { PERMISSIONS } from '../config/constants';
import {
  createUserController,
  listAssignableUsersController,
  listUsersController,
  resetUserPasswordController,
  revokeUserSessionsController,
  updateUserController,
} from '../controllers/user.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { requireStepUpPassword } from '../middlewares/stepUp.middleware';
import { validate } from '../middlewares/validate.middleware';
import { uuidParamSchema } from '../validators/auth.validator';
import {
  createUserSchema,
  resetUserPasswordSchema,
  updateUserSchema,
} from '../validators/user.validator';

const router = Router();

router.use(requireAuth);

router.get(
  '/assignable',
  requirePermission(PERMISSIONS.TASKS_VIEW_ALL, PERMISSIONS.TASKS_CREATE, PERMISSIONS.TASKS_EDIT, PERMISSIONS.TASKS_ASSIGN),
  listAssignableUsersController
);
router.get('/', requirePermission(PERMISSIONS.EMPLOYEES_MANAGE), listUsersController);
router.post('/', requirePermission(PERMISSIONS.EMPLOYEES_MANAGE), validate({ body: createUserSchema }), createUserController);
router.patch(
  '/:id',
  requirePermission(PERMISSIONS.EMPLOYEES_MANAGE),
  validate({ params: uuidParamSchema, body: updateUserSchema }),
  updateUserController
);
router.post(
  '/:id/reset-password',
  requirePermission(PERMISSIONS.EMPLOYEES_MANAGE),
  validate({ params: uuidParamSchema, body: resetUserPasswordSchema }),
  requireStepUpPassword,
  resetUserPasswordController
);
router.post(
  '/:id/revoke-sessions',
  requirePermission(PERMISSIONS.EMPLOYEES_MANAGE),
  validate({ params: uuidParamSchema }),
  revokeUserSessionsController
);

export default router;
