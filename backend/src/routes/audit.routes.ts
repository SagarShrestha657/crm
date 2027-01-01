import { Router } from 'express';
import { PERMISSIONS } from '../config/constants';
import { listAuditLogsController } from '../controllers/audit.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { validate } from '../middlewares/validate.middleware';
import { listAuditLogsQuerySchema } from '../validators/audit.validator';

const router = Router();

router.use(requireAuth);
router.get(
  '/',
  requirePermission(PERMISSIONS.AUDIT_VIEW),
  validate({ query: listAuditLogsQuerySchema }),
  listAuditLogsController
);

export default router;
