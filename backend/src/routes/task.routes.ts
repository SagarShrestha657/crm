import { Router } from 'express';
import { PERMISSIONS } from '../config/constants';
import {
  addTaskFollowupController,
  createTaskController,
  deleteTaskController,
  getTaskDetailController,
  listFollowupsController,
  listTasksController,
  submitTaskController,
  updateTaskChecklistController,
  updateTaskController,
  verifyTaskController,
} from '../controllers/task.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { requireStepUpPassword } from '../middlewares/stepUp.middleware';
import { validate } from '../middlewares/validate.middleware';
import { uuidParamSchema } from '../validators/auth.validator';
import {
  createFollowupSchema,
  createTaskSchema,
  listFollowupsQuerySchema,
  listTasksQuerySchema,
  submitTaskSchema,
  updateChecklistSchema,
  updateTaskSchema,
  verifyTaskSchema,
} from '../validators/task.validator';

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  requirePermission(PERMISSIONS.TASKS_VIEW_ALL, PERMISSIONS.TASKS_VIEW_OWN, PERMISSIONS.REVIEW_VIEW_QUEUE),
  validate({ query: listTasksQuerySchema }),
  listTasksController
);
router.get(
  '/followups',
  requirePermission(PERMISSIONS.TASKS_VIEW_ALL, PERMISSIONS.TASKS_VIEW_OWN),
  validate({ query: listFollowupsQuerySchema }),
  listFollowupsController
);
router.get(
  '/:id',
  requirePermission(PERMISSIONS.TASKS_VIEW_ALL, PERMISSIONS.TASKS_VIEW_OWN, PERMISSIONS.REVIEW_VIEW_QUEUE),
  validate({ params: uuidParamSchema }),
  getTaskDetailController
);
router.post(
  '/',
  requirePermission(PERMISSIONS.TASKS_CREATE),
  validate({ body: createTaskSchema }),
  createTaskController
);
router.patch(
  '/:id',
  requirePermission(PERMISSIONS.TASKS_EDIT, PERMISSIONS.TASKS_SUBMIT),
  validate({ params: uuidParamSchema, body: updateTaskSchema }),
  updateTaskController
);
router.patch(
  '/:id/checklist',
  requirePermission(PERMISSIONS.TASKS_EDIT, PERMISSIONS.TASKS_SUBMIT),
  validate({ params: uuidParamSchema, body: updateChecklistSchema }),
  updateTaskChecklistController
);
router.post(
  '/:id/followups',
  requirePermission(PERMISSIONS.TASKS_VIEW_ALL, PERMISSIONS.TASKS_VIEW_OWN, PERMISSIONS.TASKS_SUBMIT),
  validate({ params: uuidParamSchema, body: createFollowupSchema }),
  addTaskFollowupController
);
router.post(
  '/:id/submit',
  requirePermission(PERMISSIONS.TASKS_SUBMIT),
  validate({ params: uuidParamSchema, body: submitTaskSchema }),
  submitTaskController
);
router.post(
  '/:id/verify',
  requirePermission(PERMISSIONS.REVIEW_VERIFY),
  validate({ params: uuidParamSchema, body: verifyTaskSchema }),
  verifyTaskController
);
router.delete(
  '/:id',
  requirePermission(PERMISSIONS.TASKS_DELETE),
  validate({ params: uuidParamSchema }),
  requireStepUpPassword,
  deleteTaskController
);

export default router;
