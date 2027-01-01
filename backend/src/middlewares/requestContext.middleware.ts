import type { NextFunction, Request, Response } from 'express';
import { hashUserAgent, normalizeUserAgent } from '../utils/crypto';

export function requestContextMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const rawUa = req.get('user-agent');
  req.requestMeta = {
    ipAddress: ip.slice(0, 100),
    userAgent: normalizeUserAgent(rawUa),
    userAgentHash: hashUserAgent(rawUa),
  };
  next();
}
