import type { Request, Response } from 'express';
import { getValidatedParams } from '../middlewares/validate.middleware';
import {
  createUser,
  forceRevokeUserSessions,
  listAssignableUsers,
  listUsers,
  resetUserPassword,
  updateUser,
} from '../services/user.service';

export async function listUsersController(_req: Request, res: Response): Promise<void> {
  const items = await listUsers();
  res.json({ items });
}

export async function listAssignableUsersController(req: Request, res: Response): Promise<void> {
  const items = await listAssignableUsers(req.auth!);
  res.json({ items });
}

export async function createUserController(req: Request, res: Response): Promise<void> {
  const user = await createUser(req.body, req.auth!, req.requestMeta!);
  res.status(201).json(user);
}

export async function updateUserController(req: Request, res: Response): Promise<void> {
  const { id } = getValidatedParams<{ id: string }>(res);
  const user = await updateUser(id, req.body, req.auth!, req.requestMeta!);
  res.json(user);
}

export async function resetUserPasswordController(req: Request, res: Response): Promise<void> {
  const { id } = getValidatedParams<{ id: string }>(res);
  await resetUserPassword(
    id,
    req.body.newPassword,
    req.body.mustChangePassword,
    req.auth!,
    req.requestMeta!
  );
  res.json({ ok: true });
}

export async function revokeUserSessionsController(req: Request, res: Response): Promise<void> {
  const { id } = getValidatedParams<{ id: string }>(res);
  await forceRevokeUserSessions(id, req.auth!, req.requestMeta!);
  res.json({ ok: true });
}
