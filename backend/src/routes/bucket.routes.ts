import { Router } from 'express';
import { PERMISSIONS } from '../config/constants';
import {
  createActivityController,
  createBucketController,
  listBucketsController,
  updateActivityController,
  updateBucketController,
} from '../controllers/bucket.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { validate } from '../middlewares/validate.middleware';
import { uuidParamSchema } from '../validators/auth.validator';
import {
  createActivitySchema,
  createBucketSchema,
  updateActivitySchema,
  updateBucketSchema,
} from '../validators/bucket.validator';

const router = Router();

router.use(requireAuth);

router.get('/', requirePermission(PERMISSIONS.BUCKETS_VIEW, PERMISSIONS.TASKS_VIEW_ALL, PERMISSIONS.TASKS_VIEW_OWN), listBucketsController);
router.post('/', requirePermission(PERMISSIONS.BUCKETS_MANAGE), validate({ body: createBucketSchema }), createBucketController);
router.patch(
  '/:id',
  requirePermission(PERMISSIONS.BUCKETS_MANAGE),
  validate({ params: uuidParamSchema, body: updateBucketSchema }),
  updateBucketController
);
router.post(
  '/:id/activities',
  requirePermission(PERMISSIONS.BUCKETS_MANAGE),
  validate({ params: uuidParamSchema, body: createActivitySchema }),
  createActivityController
);
router.patch(
  '/activities/:id',
  requirePermission(PERMISSIONS.BUCKETS_MANAGE),
  validate({ params: uuidParamSchema, body: updateActivitySchema }),
  updateActivityController
);

export default router;
