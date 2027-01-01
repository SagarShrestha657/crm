import type { NextFunction, Request, Response } from 'express';
import { sql } from 'drizzle-orm';
import { env } from '../config/env';
import { db } from '../db';
import { Errors } from '../utils/AppError';
import { hashIp } from '../utils/crypto';

/**
 * Atomic single-RTT PostgreSQL IP rate limiter for login (zero backend cache).
 */
export async function loginRateLimitMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ip = req.requestMeta?.ipAddress ?? 'unknown';
    const ipHash = hashIp(ip);
    const windowMs = env.IP_LOGIN_WINDOW_MINUTES * 60_000;
    const cutoff = new Date(Date.now() - windowMs);

    const res = await db.execute(sql`
      INSERT INTO login_ip_throttle (ip_hash, window_started_at, attempt_count)
      VALUES (${ipHash}, now(), 1)
      ON CONFLICT (ip_hash) DO UPDATE SET
        window_started_at = CASE
          WHEN login_ip_throttle.window_started_at < ${cutoff} THEN now()
          ELSE login_ip_throttle.window_started_at
        END,
        attempt_count = CASE
          WHEN login_ip_throttle.window_started_at < ${cutoff} THEN 1
          ELSE login_ip_throttle.attempt_count + 1
        END
      RETURNING attempt_count
    `);

    const attemptCount = Number((res.rows[0] as { attempt_count: number })?.attempt_count ?? 1);
    if (attemptCount > env.IP_LOGIN_MAX_ATTEMPTS) {
      throw Errors.tooManyRequests(
        `Too many login attempts. Please wait ${env.IP_LOGIN_WINDOW_MINUTES} minutes and try again.`
      );
    }

    next();
  } catch (err) {
    next(err);
  }
}
