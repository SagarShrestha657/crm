import { Router } from 'express';
import { PERMISSIONS } from '../config/constants';
import {
  bucketSummaryController,
  dashboardSummaryController,
  exportTasksCsvController,
  teamPerformanceController,
} from '../controllers/report.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { requireStepUpPassword } from '../middlewares/stepUp.middleware';
import { validate } from '../middlewares/validate.middleware';
import { exportTasksSchema } from '../validators/report.validator';

const router = Router();

router.use(requireAuth);

router.get(
  '/dashboard',
  requirePermission(PERMISSIONS.DASHBOARD_VIEW_ALL, PERMISSIONS.DASHBOARD_VIEW_OWN),
  dashboardSummaryController
);
router.get(
  '/team-performance',
  requirePermission(PERMISSIONS.TEAM_VIEW_PERFORMANCE),
  teamPerformanceController
);
router.get('/buckets', requirePermission(PERMISSIONS.REPORTS_VIEW), bucketSummaryController);
router.post(
  '/tasks-export',
  requirePermission(PERMISSIONS.REPORTS_EXPORT_CSV),
  validate({ body: exportTasksSchema }),
  requireStepUpPassword,
  exportTasksCsvController
);

export default router;
