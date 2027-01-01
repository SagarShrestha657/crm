import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { isProduction } from '../config/env';
import { AppError } from '../utils/AppError';

interface PgErrorShape {
  code?: string;
  constraint?: string;
  cause?: PgErrorShape;
}

function getPgError(err: unknown): PgErrorShape | null {
  if (!err || typeof err !== 'object') return null;
  const candidate = err as PgErrorShape;
  if (candidate.code && typeof candidate.code === 'string') return candidate;
  if (candidate.cause && typeof candidate.cause === 'object') return getPgError(candidate.cause);
  return null;
}

export function notFoundMiddleware(_req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: 'The requested API endpoint does not exist.',
    },
  });
}

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request input.',
        details: err.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      },
    });
    return;
  }

  const pgErr = getPgError(err);
  if (pgErr) {
    if (pgErr.code === '23505') {
      if (pgErr.constraint === 'uniq_single_system_admin' || pgErr.constraint === 'uniq_system_admin_role') {
        res.status(409).json({
          error: {
            code: 'SINGLE_ADMIN_VIOLATION',
            message: 'Only one Admin account and role are allowed in this system.',
          },
        });
        return;
      }
      res.status(409).json({
        error: {
          code: 'DUPLICATE_RECORD',
          message: 'A record with that unique value already exists.',
        },
      });
      return;
    }
    if (pgErr.code === '23514' && pgErr.constraint === 'chk_maker_checker_distinct') {
      res.status(400).json({
        error: {
          code: 'SELF_CHECK_FORBIDDEN',
          message: 'The task assignee cannot also be the checker.',
        },
      });
      return;
    }
    if (pgErr.code === '23503') {
      res.status(400).json({
        error: {
          code: 'INVALID_REFERENCE',
          message: 'Referenced record does not exist or cannot be removed while in use.',
        },
      });
      return;
    }
    if (pgErr.code === '22P02') {
      res.status(400).json({
        error: {
          code: 'INVALID_IDENTIFIER',
          message: 'Malformed identifier format.',
        },
      });
      return;
    }
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Request body contains invalid JSON.',
      },
    });
    return;
  }

  console.error('Unhandled API error:', err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: isProduction
        ? 'An unexpected error occurred.'
        : err instanceof Error
          ? err.message
          : 'Unknown internal error',
    },
  });
}
