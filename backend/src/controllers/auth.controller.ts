import type { Request, Response } from 'express';
import { REFRESH_COOKIE_NAME } from '../config/constants';
import {
  changeOwnPassword,
  getLoginOptions,
  loginWithPassword,
  logoutByRefreshToken,
  rotateRefreshToken,
} from '../services/auth.service';
import { revokeAllUserSessions } from '../services/session.service';
import { writeAuditLog } from '../services/audit.service';
import { Errors } from '../utils/AppError';
import { clearAuthCookies, setAccessCookie, setRefreshCookie } from '../utils/cookies';

export async function loginOptionsController(_req: Request, res: Response): Promise<void> {
  const data = await getLoginOptions();
  res.json(data);
}

export async function loginController(req: Request, res: Response): Promise<void> {
  const result = await loginWithPassword(req.body, req.requestMeta!);
  setAccessCookie(res, result.accessToken);
  setRefreshCookie(res, result.refreshToken, result.refreshCookieMaxAgeMs);
  res.json({
    user: result.user,
    permissions: result.permissions,
  });
}

export async function refreshController(req: Request, res: Response): Promise<void> {
  try {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME];
    const result = await rotateRefreshToken(rawRefresh, req.requestMeta!);
    setAccessCookie(res, result.accessToken);
    setRefreshCookie(res, result.refreshToken, result.refreshCookieMaxAgeMs);
    res.json({
      user: result.user,
      permissions: result.permissions,
    });
  } catch (err) {
    clearAuthCookies(res);
    throw err;
  }
}

export async function logoutController(req: Request, res: Response): Promise<void> {
  const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME];
  await logoutByRefreshToken(rawRefresh, req.requestMeta!);
  clearAuthCookies(res);
  res.json({ ok: true });
}

export async function logoutAllController(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw Errors.unauthorized();
  await revokeAllUserSessions(req.auth.id, 'user_logout_all');
  await writeAuditLog({
    actorId: req.auth.id,
    actorUsername: req.auth.username,
    action: 'auth.logout_all',
    entityType: 'user',
    entityId: req.auth.id,
    requestMeta: req.requestMeta,
  });
  clearAuthCookies(res);
  res.json({ ok: true });
}

export async function meController(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw Errors.unauthorized();
  res.json({
    user: {
      id: req.auth.id,
      username: req.auth.username,
      displayName: req.auth.displayName,
      roleId: req.auth.roleId,
      roleName: req.auth.roleName,
      isSystemAdmin: req.auth.isSystemAdmin,
      mustChangePassword: req.auth.mustChangePassword,
    },
    permissions: req.auth.permissions,
  });
}

export async function changePasswordController(req: Request, res: Response): Promise<void> {
  if (!req.auth) throw Errors.unauthorized();
  const result = await changeOwnPassword(
    req.auth.id,
    req.auth.username,
    req.body.currentPassword,
    req.body.newPassword,
    req.requestMeta!
  );
  setAccessCookie(res, result.accessToken);
  setRefreshCookie(res, result.refreshToken, result.refreshCookieMaxAgeMs);
  res.json({
    user: result.user,
    permissions: result.permissions,
  });
}
