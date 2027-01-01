import type { NextFunction, Request, Response } from 'express';
import { env, isProduction } from '../config/env';
import { Errors } from '../utils/AppError';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function extractOrigin(urlValue: string | undefined): string | null {
  if (!urlValue) return null;
  try {
    return new URL(urlValue).origin;
  } catch {
    return null;
  }
}

/**
 * Multi-layered CSRF defense for cookie-authenticated endpoints:
 * 1. Validates Origin/Referer against the exact FRONTEND_ORIGINS allowlist.
 * 2. Requires custom header `X-Requested-With: fetch` on state-changing calls.
 */
export function csrfMiddleware(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const originHeader = req.get('origin');
  const refererOrigin = extractOrigin(req.get('referer'));
  const candidateOrigin = originHeader ? originHeader.replace(/\/+$/, '') : refererOrigin;

  if (candidateOrigin) {
    if (!env.FRONTEND_ORIGINS.includes(candidateOrigin)) {
      return next(Errors.forbidden('Request origin is not allowed', 'CSRF_ORIGIN_DENIED'));
    }
  } else if (isProduction) {
    return next(Errors.forbidden('Origin header is required', 'CSRF_ORIGIN_REQUIRED'));
  }

  const requestedWith = req.get('x-requested-with');
  if (!requestedWith || requestedWith.toLowerCase() !== 'fetch') {
    return next(Errors.forbidden('Missing required CSRF request header', 'CSRF_HEADER_MISSING'));
  }

  next();
}
