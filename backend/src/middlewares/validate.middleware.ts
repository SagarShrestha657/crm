import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';

interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

/**
 * Validates request body/query/params using Zod.
 * Express 5 exposes `req.query` as a getter-only property, so parsed query/params
 * are stored safely on `res.locals.validated`.
 */
export function validate(schemas: ValidationSchemas) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      res.locals.validated = res.locals.validated ?? {};
      if (schemas.body) {
        req.body = schemas.body.parse(req.body ?? {});
        res.locals.validated.body = req.body;
      }
      if (schemas.query) {
        res.locals.validated.query = schemas.query.parse(req.query ?? {});
      }
      if (schemas.params) {
        res.locals.validated.params = schemas.params.parse(req.params ?? {});
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function getValidatedQuery<T>(res: Response): T {
  return res.locals.validated?.query as T;
}

export function getValidatedParams<T>(res: Response): T {
  return res.locals.validated?.params as T;
}
