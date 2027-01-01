import type { NextFunction, Request, Response } from 'express';
import { sql } from 'drizzle-orm';
import { ACCESS_COOKIE_NAME, type PermissionEffect } from '../config/constants';
import { db } from '../db';
import { writeAuditLog } from '../services/audit.service';
import { revokeSessionFamily } from '../services/session.service';
import { verifyAccessToken } from '../services/token.service';
import { Errors } from '../utils/AppError';
import { clearAuthCookies } from '../utils/cookies';
import { safeEqualHex } from '../utils/crypto';
import { decryptText } from '../utils/encryption';
import { resolveEffectivePermissions } from '../utils/permissions';

interface AuthLookupRow {
  session_id: string;
  family_id: string;
  session_user_id: string;
  user_agent_hash: string;
  ip_address: string;
  expires_at: Date | string;
  absolute_expires_at: Date | string;
  revoked_at: Date | string | null;
  user_id: string;
  username: string;
  display_name: string;
  role_id: string;
  role_name: string;
  role_is_active: boolean;
  is_system_admin: boolean;
  is_active: boolean;
  must_change_password: boolean;
  token_version: number;
  role_perms: string[] | null;
  user_overrides: Array<{ permissionKey: string; effect: PermissionEffect }> | null;
}

/**
 * Single-RTT auth + session + RBAC verification against PostgreSQL (zero backend cache).
 * Replaces 3 sequential round-trips (4 queries) with 1 PK/index-backed query.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[ACCESS_COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      throw Errors.unauthorized('Authentication required', 'AUTH_MISSING');
    }

    const payload = verifyAccessToken(token);

    const result = await db.execute(sql`
      SELECT
        s.id AS session_id,
        s.family_id,
        s.user_id AS session_user_id,
        s.user_agent_hash,
        s.ip_address,
        s.expires_at,
        s.absolute_expires_at,
        s.revoked_at,
        u.id AS user_id,
        u.username,
        u.display_name,
        u.role_id,
        r.name AS role_name,
        r.is_active AS role_is_active,
        u.is_system_admin,
        u.is_active,
        u.must_change_password,
        u.token_version,
        COALESCE(
          (SELECT array_agg(rp.permission_key) FROM role_permissions rp WHERE rp.role_id = u.role_id),
          ARRAY[]::text[]
        ) AS role_perms,
        COALESCE(
          (SELECT jsonb_agg(jsonb_build_object('permissionKey', up.permission_key, 'effect', up.effect))
           FROM user_permissions up WHERE up.user_id = u.id),
          '[]'::jsonb
        ) AS user_overrides
      FROM refresh_sessions s
      INNER JOIN users u ON u.id = s.user_id
      INNER JOIN roles r ON r.id = u.role_id
      WHERE s.id = ${payload.sid}
      LIMIT 1
    `);

    const row = result.rows[0] as unknown as AuthLookupRow | undefined;
    const now = new Date();
    if (
      !row ||
      row.revoked_at !== null ||
      new Date(row.expires_at) <= now ||
      new Date(row.absolute_expires_at) <= now ||
      row.session_user_id !== payload.sub ||
      row.family_id !== payload.fid
    ) {
      clearAuthCookies(res);
      throw Errors.unauthorized('Session is no longer active', 'SESSION_REVOKED');
    }

    const currentUaHash = req.requestMeta?.userAgentHash ?? '';
    if (!safeEqualHex(row.user_agent_hash, currentUaHash)) {
      await revokeSessionFamily(row.family_id, 'ua_fingerprint_mismatch');
      await writeAuditLog({
        actorId: row.user_id,
        actorUsername: row.username,
        action: 'security.session_anomaly',
        entityType: 'session',
        entityId: row.session_id,
        metadata: {
          reason: 'user_agent_mismatch_on_access',
          familyId: row.family_id,
          sessionIp: decryptText(row.ip_address),
          requestIp: req.requestMeta?.ipAddress ?? 'unknown',
        },
        requestMeta: req.requestMeta,
      });
      clearAuthCookies(res);
      throw Errors.unauthorized('Session terminated due to security anomaly', 'SESSION_ANOMALY');
    }

    if (!row.is_active || !row.role_is_active || row.token_version !== payload.tv) {
      clearAuthCookies(res);
      throw Errors.unauthorized('Account session invalidated', 'SESSION_INVALIDATED');
    }

    const effectivePermissions = resolveEffectivePermissions(
      row.is_system_admin,
      row.role_perms ?? [],
      row.user_overrides ?? []
    );

    req.auth = {
      id: row.user_id,
      username: row.username,
      displayName: row.display_name,
      roleId: row.role_id,
      roleName: row.role_name,
      isSystemAdmin: row.is_system_admin,
      mustChangePassword: row.must_change_password,
      tokenVersion: row.token_version,
      sessionId: row.session_id,
      familyId: row.family_id,
      permissions: effectivePermissions,
      permissionSet: new Set(effectivePermissions),
    };

    next();
  } catch (err) {
    next(err);
  }
}
