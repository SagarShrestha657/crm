import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { users } from '../db/schema';
import { writeAuditLog } from '../services/audit.service';
import { Errors } from '../utils/AppError';
import { verifyPassword } from '../utils/password';

/**
 * Step-up password confirmation for high-impact actions (bulk export, role changes,
 * password resets, task deletions). Reads password from POST/PATCH/DELETE JSON body
 * (`confirmPassword`) or `X-Step-Up-Password` header — never from query strings.
 */
export async function requireStepUpPassword(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.auth) {
      throw Errors.unauthorized();
    }
    const bodyPwd =
      req.body && typeof req.body === 'object' && 'confirmPassword' in req.body
        ? req.body.confirmPassword
        : undefined;
    const headerPwd = req.get('x-step-up-password');
    const candidate = typeof bodyPwd === 'string' && bodyPwd.length > 0 ? bodyPwd : headerPwd;

    if (!candidate) {
      throw Errors.forbidden(
        'Please confirm your password to complete this sensitive action.',
        'STEP_UP_REQUIRED'
      );
    }

    const [row] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, req.auth.id))
      .limit(1);

    if (!row || !(await verifyPassword(candidate, row.passwordHash))) {
      await writeAuditLog({
        actorId: req.auth.id,
        actorUsername: req.auth.username,
        action: 'security.step_up_failed',
        entityType: 'user',
        entityId: req.auth.id,
        metadata: { path: req.originalUrl, method: req.method },
        requestMeta: req.requestMeta,
      });
      throw Errors.unauthorized('Incorrect confirmation password.', 'INVALID_STEP_UP_PASSWORD');
    }

    next();
  } catch (err) {
    next(err);
  }
}
