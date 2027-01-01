import type { CookieOptions, Response } from 'express';
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from '../config/constants';
import { env } from '../config/env';

function baseCookieOptions(path: string, maxAgeMs: number): CookieOptions {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path,
    maxAge: maxAgeMs,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

export function setAccessCookie(res: Response, token: string): void {
  res.cookie(
    ACCESS_COOKIE_NAME,
    token,
    baseCookieOptions('/api/v1', env.ACCESS_TOKEN_TTL_SECONDS * 1000)
  );
}

export function setRefreshCookie(res: Response, rawToken: string, maxAgeMs: number): void {
  res.cookie(REFRESH_COOKIE_NAME, rawToken, baseCookieOptions('/api/v1/auth', maxAgeMs));
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE_NAME, baseCookieOptions('/api/v1', 0));
  res.clearCookie(REFRESH_COOKIE_NAME, baseCookieOptions('/api/v1/auth', 0));
}
