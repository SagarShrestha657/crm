import type { NextFunction, Request, Response } from 'express';
import type { PermissionKey } from '../config/constants';
import { Errors } from '../utils/AppError';

/**
 * Grants access if the authenticated user is System Admin OR holds ANY of the listed permissions.
 */
export function requirePermission(...allowedKeys: PermissionKey[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      return next(Errors.unauthorized());
    }
    if (req.auth.isSystemAdmin) {
      return next();
    }
    const allowed = allowedKeys.some((key) => req.auth!.permissionSet.has(key));
    if (!allowed) {
      return next(
        Errors.forbidden(
          `Missing required permission: ${allowedKeys.join(' or ')}`,
          'PERMISSION_DENIED'
        )
      );
    }
    next();
  };
}

export function requireSystemAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    return next(Errors.unauthorized());
  }
  if (!req.auth.isSystemAdmin) {
    return next(Errors.forbidden('Only the System Administrator can perform this action.'));
  }
  next();
}
