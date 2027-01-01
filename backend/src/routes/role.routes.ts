import { Router } from 'express';
import { PERMISSIONS } from '../config/constants';
import {
  createRoleController,
  deleteRoleController,
  listPermissionsController,
  listRolesController,
  updateRoleController,
} from '../controllers/role.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { requireStepUpPassword } from '../middlewares/stepUp.middleware';
import { validate } from '../middlewares/validate.middleware';
import { uuidParamSchema } from '../validators/auth.validator';
import { createRoleSchema, updateRoleSchema } from '../validators/role.validator';

const router = Router();

router.use(requireAuth);

router.get('/permissions', requirePermission(PERMISSIONS.ROLES_MANAGE, PERMISSIONS.EMPLOYEES_MANAGE), listPermissionsController);
router.get('/', requirePermission(PERMISSIONS.ROLES_MANAGE, PERMISSIONS.EMPLOYEES_MANAGE), listRolesController);
router.post('/', requirePermission(PERMISSIONS.ROLES_MANAGE), validate({ body: createRoleSchema }), createRoleController);
router.patch(
  '/:id',
  requirePermission(PERMISSIONS.ROLES_MANAGE),
  validate({ params: uuidParamSchema, body: updateRoleSchema }),
  requireStepUpPassword,
  updateRoleController
);
router.delete(
  '/:id',
  requirePermission(PERMISSIONS.ROLES_MANAGE),
  validate({ params: uuidParamSchema }),
  requireStepUpPassword,
  deleteRoleController
);

export default router;
