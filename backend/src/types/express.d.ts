import type { AuthUser, RequestMeta } from './auth.types';

declare global {
  namespace Express {
    interface Request {
      auth?: AuthUser;
      requestMeta?: RequestMeta;
    }
  }
}

export {};
