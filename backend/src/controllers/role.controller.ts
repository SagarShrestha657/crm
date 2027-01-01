import type { Request, Response } from 'express';
import { getValidatedParams } from '../middlewares/validate.middleware';
import {
  createRole,
  deactivateRole,
  listPermissionCatalog,
  listRoles,
  updateRole,
} from '../services/role.service';

export async function listPermissionsController(_req: Request, res: Response): Promise<void> {
  const items = await listPermissionCatalog();
  res.json({ items });
}

export async function listRolesController(_req: Request, res: Response): Promise<void> {
  const items = await listRoles();
  res.json({ items });
}

export async function createRoleController(req: Request, res: Response): Promise<void> {
  const role = await createRole(req.body, req.auth!, req.requestMeta!);
  res.status(201).json(role);
}

export async function updateRoleController(req: Request, res: Response): Promise<void> {
  const { id } = getValidatedParams<{ id: string }>(res);
  const role = await updateRole(id, req.body, req.auth!, req.requestMeta!);
  res.json(role);
}

export async function deleteRoleController(req: Request, res: Response): Promise<void> {
  const { id } = getValidatedParams<{ id: string }>(res);
  await deactivateRole(id, req.auth!, req.requestMeta!);
  res.json({ ok: true });
}
