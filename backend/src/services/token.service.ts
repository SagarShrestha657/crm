import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import type { AccessTokenPayload } from '../types/auth.types';
import { Errors } from '../utils/AppError';

export function signAccessToken(payload: Omit<AccessTokenPayload, 'iat' | 'exp' | 'iss' | 'aud'>): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });
    if (!decoded || typeof decoded === 'string') {
      throw Errors.unauthorized('Invalid token payload', 'TOKEN_INVALID');
    }
    const payload = decoded as AccessTokenPayload;
    if (!payload.sub || !payload.sid || !payload.fid || typeof payload.tv !== 'number') {
      throw Errors.unauthorized('Malformed token claims', 'TOKEN_INVALID');
    }
    return payload;
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw Errors.unauthorized('Access token expired', 'TOKEN_EXPIRED');
    }
    throw Errors.unauthorized('Invalid authentication token', 'TOKEN_INVALID');
  }
}
