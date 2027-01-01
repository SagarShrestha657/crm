import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { type PermissionEffect } from '../config/constants';
import { env } from '../config/env';
import { db } from '../db';
import {
  refreshSessions,
  roles,
  users,
} from '../db/schema';
import type { RequestMeta } from '../types/auth.types';
import { Errors } from '../utils/AppError';
import { safeEqualHex, sha256Hex } from '../utils/crypto';
import { decryptText } from '../utils/encryption';
import { hashPassword, verifyPassword } from '../utils/password';
import { resolveEffectivePermissions } from '../utils/permissions';
import { writeAuditLog } from './audit.service';
import { createSession, revokeAllUserSessions, revokeSessionFamily } from './session.service';
import { signAccessToken } from './token.service';

async function loadPublicUserWithPermissions(userId: string) {
  const result = await db.execute(sql`
    SELECT
      u.id,
      u.username,
      u.display_name,
      u.role_id,
      r.name AS role_name,
      r.is_active AS role_is_active,
      u.is_system_admin,
      u.is_active,
      u.must_change_password,
      u.token_version,
      u.last_login_at,
      COALESCE(
        (SELECT array_agg(rp.permission_key) FROM role_permissions rp WHERE rp.role_id = u.role_id),
        ARRAY[]::text[]
      ) AS role_perms,
      COALESCE(
        (SELECT jsonb_agg(jsonb_build_object('permissionKey', up.permission_key, 'effect', up.effect))
         FROM user_permissions up WHERE up.user_id = u.id),
        '[]'::jsonb
      ) AS user_overrides
    FROM users u
    INNER JOIN roles r ON r.id = u.role_id
    WHERE u.id = ${userId}
    LIMIT 1
  `);

  const account = result.rows[0] as
    | {
        id: string;
        username: string;
        display_name: string;
        role_id: string;
        role_name: string;
        role_is_active: boolean;
        is_system_admin: boolean;
        is_active: boolean;
        must_change_password: boolean;
        token_version: number;
        last_login_at: Date | string | null;
        role_perms: string[] | null;
        user_overrides: Array<{ permissionKey: string; effect: PermissionEffect }> | null;
      }
    | undefined;

  if (!account || !account.is_active || !account.role_is_active) {
    return null;
  }

  const permissions = resolveEffectivePermissions(
    account.is_system_admin,
    account.role_perms ?? [],
    account.user_overrides ?? []
  );

  return {
    user: {
      id: account.id,
      username: account.username,
      displayName: account.display_name,
      roleId: account.role_id,
      roleName: account.role_name,
      isSystemAdmin: account.is_system_admin,
      mustChangePassword: account.must_change_password,
      lastLoginAt: account.last_login_at,
    },
    tokenVersion: account.token_version,
    permissions,
  };
}

/**
 * Returns ONLY minimal public display choices for the select-dropdown login screen.
 * Never returns emails, phone numbers, permissions, or admin flags.
 */
export async function getLoginOptions() {
  const [activeRoles, activeUsers] = await Promise.all([
    db
      .select({
        id: roles.id,
        name: roles.name,
        isSystemAdmin: roles.isSystemAdmin,
      })
      .from(roles)
      .where(eq(roles.isActive, true))
      .orderBy(sql`${roles.isSystemAdmin} DESC`, asc(roles.name)),
    db
      .select({
        id: users.id,
        displayName: users.displayName,
        roleId: users.roleId,
      })
      .from(users)
      .innerJoin(roles, eq(roles.id, users.roleId))
      .where(and(eq(users.isActive, true), eq(roles.isActive, true)))
      .orderBy(asc(users.displayName)),
  ]);

  return {
    roles: activeRoles.map((r) => ({ id: r.id, name: r.name })),
    users: activeUsers,
  };
}

export async function loginWithPassword(
  input: { roleId: string; userId: string; password: string },
  requestMeta: RequestMeta
) {
  const now = new Date();
  const [account] = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      passwordHash: users.passwordHash,
      roleId: users.roleId,
      roleIsActive: roles.isActive,
      isActive: users.isActive,
      failedLoginCount: users.failedLoginCount,
      lockedUntil: users.lockedUntil,
      tokenVersion: users.tokenVersion,
    })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(eq(users.id, input.userId))
    .limit(1);

  if (!account || !account.isActive || !account.roleIsActive || account.roleId !== input.roleId) {
    await writeAuditLog({
      action: 'auth.login_failed',
      entityType: 'user',
      entityId: input.userId,
      metadata: { reason: 'account_or_role_mismatch' },
      requestMeta,
    });
    throw Errors.unauthorized('Invalid credentials', 'INVALID_CREDENTIALS');
  }

  if (account.lockedUntil && account.lockedUntil > now) {
    const remainingMinutes = Math.max(
      1,
      Math.ceil((account.lockedUntil.getTime() - now.getTime()) / 60_000)
    );
    await writeAuditLog({
      actorId: account.id,
      actorUsername: account.username,
      action: 'auth.login_blocked_locked',
      entityType: 'user',
      entityId: account.id,
      metadata: { remainingMinutes },
      requestMeta,
    });
    throw Errors.locked(
      `Account temporarily locked due to repeated failed attempts. Try again in ${remainingMinutes} minute(s).`
    );
  }

  const validPassword = await verifyPassword(input.password, account.passwordHash);
  if (!validPassword) {
    const nextFailCount = account.failedLoginCount + 1;
    const shouldLock = nextFailCount >= env.MAX_FAILED_LOGINS;
    const lockedUntil = shouldLock
      ? new Date(now.getTime() + env.LOCKOUT_MINUTES * 60_000)
      : null;

    await db
      .update(users)
      .set({
        failedLoginCount: shouldLock ? 0 : nextFailCount,
        lockedUntil,
        updatedAt: now,
      })
      .where(eq(users.id, account.id));

    await writeAuditLog({
      actorId: account.id,
      actorUsername: account.username,
      action: shouldLock ? 'auth.account_locked' : 'auth.login_failed',
      entityType: 'user',
      entityId: account.id,
      metadata: { failedAttempts: nextFailCount, locked: shouldLock },
      requestMeta,
    });

    throw Errors.unauthorized('Invalid credentials', 'INVALID_CREDENTIALS');
  }

  const sessionResult = await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        failedLoginCount: 0,
        lockedUntil: null,
        lastLoginAt: now,
        updatedAt: now,
      })
      .where(eq(users.id, account.id));

    const created = await createSession(account.id, requestMeta, tx);

    await writeAuditLog(
      {
        actorId: account.id,
        actorUsername: account.username,
        action: 'auth.login_success',
        entityType: 'session',
        entityId: created.session.id,
        metadata: { familyId: created.session.familyId },
        requestMeta,
      },
      tx
    );

    return created;
  });

  const hydrated = await loadPublicUserWithPermissions(account.id);
  if (!hydrated) {
    throw Errors.unauthorized('Invalid credentials', 'INVALID_CREDENTIALS');
  }

  const accessToken = signAccessToken({
    sub: account.id,
    sid: sessionResult.session.id,
    fid: sessionResult.session.familyId,
    tv: hydrated.tokenVersion,
  });

  return {
    accessToken,
    refreshToken: sessionResult.rawRefreshToken,
    refreshCookieMaxAgeMs: sessionResult.cookieMaxAgeMs,
    user: hydrated.user,
    permissions: hydrated.permissions,
  };
}

/**
 * Rotates an opaque SHA-256-hashed refresh token inside a row-locked transaction.
 * Reusing any already-rotated/revoked token triggers full family revocation & audit alert.
 */
export async function rotateRefreshToken(rawToken: string, requestMeta: RequestMeta) {
  if (!rawToken) {
    throw Errors.unauthorized('Missing refresh token', 'REFRESH_MISSING');
  }

  const tokenHash = sha256Hex(rawToken);
  const now = new Date();

  const outcome = await db.transaction(async (tx) => {
    const lockedResult = await tx.execute(sql`
      SELECT id, family_id, user_id, token_hash, user_agent_hash, ip_address,
             expires_at, absolute_expires_at, revoked_at, replaced_by_id
      FROM refresh_sessions
      WHERE token_hash = ${tokenHash}
      LIMIT 1
      FOR UPDATE
    `);

    const row = lockedResult.rows[0] as
      | {
          id: string;
          family_id: string;
          user_id: string;
          token_hash: string;
          user_agent_hash: string;
          ip_address: string;
          expires_at: Date;
          absolute_expires_at: Date;
          revoked_at: Date | null;
          replaced_by_id: string | null;
        }
      | undefined;

    if (!row) {
      return { status: 'invalid' as const };
    }

    if (row.revoked_at !== null) {
      await revokeSessionFamily(row.family_id, 'token_reuse_detected', tx);
      await writeAuditLog(
        {
          actorId: row.user_id,
          action: 'security.token_reuse_detected',
          entityType: 'session',
          entityId: row.id,
          metadata: {
            familyId: row.family_id,
            originalIp: decryptText(row.ip_address),
            requestIp: requestMeta.ipAddress,
          },
          requestMeta,
        },
        tx
      );
      return { status: 'reuse' as const };
    }

    if (new Date(row.expires_at) <= now || new Date(row.absolute_expires_at) <= now) {
      await tx
        .update(refreshSessions)
        .set({ revokedAt: now, revokeReason: 'expired' })
        .where(eq(refreshSessions.id, row.id));
      return { status: 'expired' as const };
    }

    if (!safeEqualHex(row.user_agent_hash, requestMeta.userAgentHash)) {
      await revokeSessionFamily(row.family_id, 'ua_fingerprint_mismatch', tx);
      await writeAuditLog(
        {
          actorId: row.user_id,
          action: 'security.session_anomaly',
          entityType: 'session',
          entityId: row.id,
          metadata: {
            reason: 'user_agent_mismatch_on_refresh',
            familyId: row.family_id,
            originalIp: decryptText(row.ip_address),
            requestIp: requestMeta.ipAddress,
          },
          requestMeta,
        },
        tx
      );
      return { status: 'anomaly' as const };
    }

    const rotated = await createSession(row.user_id, requestMeta, tx, {
      familyId: row.family_id,
      absoluteExpiresAt: new Date(row.absolute_expires_at),
    });

    await tx
      .update(refreshSessions)
      .set({
        revokedAt: now,
        revokeReason: 'rotated',
        replacedById: rotated.session.id,
        lastSeenAt: now,
      })
      .where(and(eq(refreshSessions.id, row.id), isNull(refreshSessions.revokedAt)));

    return {
      status: 'ok' as const,
      userId: row.user_id,
      session: rotated.session,
      rawRefreshToken: rotated.rawRefreshToken,
      cookieMaxAgeMs: rotated.cookieMaxAgeMs,
    };
  });

  if (outcome.status === 'reuse') {
    throw Errors.unauthorized(
      'Suspicious session reuse detected. Please log in again.',
      'TOKEN_REUSE_DETECTED'
    );
  }
  if (outcome.status === 'anomaly') {
    throw Errors.unauthorized(
      'Session terminated due to device mismatch. Please log in again.',
      'SESSION_ANOMALY'
    );
  }
  if (outcome.status !== 'ok') {
    throw Errors.unauthorized('Session expired. Please log in again.', 'REFRESH_EXPIRED');
  }

  const hydrated = await loadPublicUserWithPermissions(outcome.userId);
  if (!hydrated) {
    await revokeSessionFamily(outcome.session.familyId, 'account_disabled');
    throw Errors.unauthorized('Account is disabled.', 'ACCOUNT_DISABLED');
  }

  const accessToken = signAccessToken({
    sub: outcome.userId,
    sid: outcome.session.id,
    fid: outcome.session.familyId,
    tv: hydrated.tokenVersion,
  });

  return {
    accessToken,
    refreshToken: outcome.rawRefreshToken,
    refreshCookieMaxAgeMs: outcome.cookieMaxAgeMs,
    user: hydrated.user,
    permissions: hydrated.permissions,
  };
}

export async function logoutByRefreshToken(rawToken: string | undefined, requestMeta: RequestMeta) {
  if (!rawToken) return;
  const tokenHash = sha256Hex(rawToken);
  const [session] = await db
    .select()
    .from(refreshSessions)
    .where(eq(refreshSessions.tokenHash, tokenHash))
    .limit(1);

  if (session) {
    await revokeSessionFamily(session.familyId, 'user_logout');
    await writeAuditLog({
      actorId: session.userId,
      action: 'auth.logout',
      entityType: 'session',
      entityId: session.id,
      metadata: { familyId: session.familyId },
      requestMeta,
    });
  }
}

export async function changeOwnPassword(
  userId: string,
  username: string,
  currentPassword: string,
  newPassword: string,
  requestMeta: RequestMeta
) {
  const [account] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!account || !(await verifyPassword(currentPassword, account.passwordHash))) {
    throw Errors.unauthorized('Current password is incorrect.', 'INVALID_PASSWORD');
  }

  const newHash = await hashPassword(newPassword);

  const fresh = await db.transaction(async (tx) => {
    await revokeAllUserSessions(userId, 'password_changed', tx);
    await tx
      .update(users)
      .set({
        passwordHash: newHash,
        mustChangePassword: false,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));

    const created = await createSession(userId, requestMeta, tx);

    await writeAuditLog(
      {
        actorId: userId,
        actorUsername: username,
        action: 'auth.password_changed',
        entityType: 'user',
        entityId: userId,
        requestMeta,
      },
      tx
    );
    return created;
  });

  const hydrated = await loadPublicUserWithPermissions(userId);
  if (!hydrated) throw Errors.unauthorized();

  const accessToken = signAccessToken({
    sub: userId,
    sid: fresh.session.id,
    fid: fresh.session.familyId,
    tv: hydrated.tokenVersion,
  });

  return {
    accessToken,
    refreshToken: fresh.rawRefreshToken,
    refreshCookieMaxAgeMs: fresh.cookieMaxAgeMs,
    user: hydrated.user,
    permissions: hydrated.permissions,
  };
}
