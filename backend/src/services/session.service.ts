import crypto from 'node:crypto';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { env } from '../config/env';
import { db, type DbExecutor } from '../db';
import { refreshSessions, users } from '../db/schema';
import type { RequestMeta } from '../types/auth.types';
import { generateOpaqueToken, sha256Hex } from '../utils/crypto';
import { encryptText } from '../utils/encryption';

export async function getActiveSessionById(sessionId: string) {
  const [row] = await db
    .select()
    .from(refreshSessions)
    .where(eq(refreshSessions.id, sessionId))
    .limit(1);
  return row ?? null;
}

export async function createSession(
  userId: string,
  requestMeta: RequestMeta,
  executor: DbExecutor = db,
  options?: { familyId?: string; absoluteExpiresAt?: Date }
) {
  const rawRefreshToken = generateOpaqueToken(32);
  const tokenHash = sha256Hex(rawRefreshToken);
  const now = new Date();
  const absoluteExpiresAt =
    options?.absoluteExpiresAt ?? new Date(now.getTime() + env.REFRESH_ABSOLUTE_TTL_SECONDS * 1000);
  const slidingExpiresAt = new Date(now.getTime() + env.REFRESH_TOKEN_TTL_SECONDS * 1000);
  const expiresAt = slidingExpiresAt < absoluteExpiresAt ? slidingExpiresAt : absoluteExpiresAt;
  const familyId = options?.familyId ?? crypto.randomUUID();

  const [session] = await executor
    .insert(refreshSessions)
    .values({
      familyId,
      userId,
      tokenHash,
      userAgentHash: requestMeta.userAgentHash,
      ipAddress: encryptText(requestMeta.ipAddress),
      lastSeenAt: now,
      expiresAt,
      absoluteExpiresAt,
    })
    .returning();

  return {
    session,
    rawRefreshToken,
    cookieMaxAgeMs: Math.max(0, expiresAt.getTime() - now.getTime()),
  };
}

export async function revokeSessionFamily(
  familyId: string,
  reason: string,
  executor: DbExecutor = db
): Promise<void> {
  await executor
    .update(refreshSessions)
    .set({
      revokedAt: new Date(),
      revokeReason: reason,
    })
    .where(and(eq(refreshSessions.familyId, familyId), isNull(refreshSessions.revokedAt)));
}

export async function revokeAllUserSessions(
  userId: string,
  reason: string,
  executor: DbExecutor = db
): Promise<void> {
  const now = new Date();
  await executor
    .update(refreshSessions)
    .set({ revokedAt: now, revokeReason: reason })
    .where(and(eq(refreshSessions.userId, userId), isNull(refreshSessions.revokedAt)));

  await executor
    .update(users)
    .set({
      tokenVersion: sql`${users.tokenVersion} + 1`,
      updatedAt: now,
    })
    .where(eq(users.id, userId));
}

/**
 * Industry-standard retention cleanup:
 * - Preserves all active sessions AND all rotated/revoked rows within their family's
 *   absolute expiry window (so token-reuse/theft detection remains intact for the full 7 days).
 * - Purges session rows whose `absolute_expires_at` passed more than 7 days ago
 *   (plus stale IP rate-limit rows older than 24 hours).
 */
export async function purgeExpiredSessionsAndThrottles(): Promise<{
  deletedSessions: number;
  deletedThrottles: number;
}> {
  const [sessionsRes, throttleRes] = await Promise.all([
    db.execute(sql`
      DELETE FROM refresh_sessions
      WHERE absolute_expires_at < now() - interval '7 days'
    `),
    db.execute(sql`
      DELETE FROM login_ip_throttle
      WHERE window_started_at < now() - interval '1 day'
    `),
  ]);

  return {
    deletedSessions: sessionsRes.rowCount ?? 0,
    deletedThrottles: throttleRes.rowCount ?? 0,
  };
}
