import { Router } from 'express';
import { PERMISSIONS } from '../config/constants';
import {
  createClientController,
  listClientsController,
  updateClientController,
} from '../controllers/client.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { validate } from '../middlewares/validate.middleware';
import { uuidParamSchema } from '../validators/auth.validator';
import {
  createClientSchema,
  listClientsQuerySchema,
  updateClientSchema,
} from '../validators/client.validator';

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  requirePermission(PERMISSIONS.CLIENTS_VIEW, PERMISSIONS.TASKS_CREATE, PERMISSIONS.TASKS_EDIT),
  validate({ query: listClientsQuerySchema }),
  listClientsController
);
router.post(
  '/',
  requirePermission(PERMISSIONS.CLIENTS_CREATE),
  validate({ body: createClientSchema }),
  createClientController
);
router.patch(
  '/:id',
  requirePermission(PERMISSIONS.CLIENTS_EDIT),
  validate({ params: uuidParamSchema, body: updateClientSchema }),
  updateClientController
);

export default router;
