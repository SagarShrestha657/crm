import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { csrfMiddleware } from './middlewares/csrf.middleware';
import { errorMiddleware, notFoundMiddleware } from './middlewares/error.middleware';
import { requestContextMiddleware } from './middlewares/requestContext.middleware';
import apiRouter from './routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY);
  app.disable('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // Prevent search engine indexing on internal CRM APIs + expose lightweight Server-Timing
  app.use((_req, res, next) => {
    const start = process.hrtime.bigint();
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'no-store');
    const origWriteHead = res.writeHead;
    res.writeHead = function patchedWriteHead(this: typeof res, ...args: Parameters<typeof origWriteHead>) {
      if (!res.headersSent) {
        const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
        res.setHeader('Server-Timing', `app;dur=${elapsedMs.toFixed(1)}`);
      }
      return origWriteHead.apply(this, args);
    } as typeof origWriteHead;
    next();
  });

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (env.FRONTEND_ORIGINS.includes(origin.replace(/\/+$/, ''))) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-Requested-With', 'X-Step-Up-Password'],
      exposedHeaders: ['Content-Disposition'],
    })
  );

  app.use(express.json({ limit: '512kb' }));
  app.use(cookieParser());
  app.use(requestContextMiddleware);

  // CSRF check applies to all state-changing API routes
  app.use('/api/v1', csrfMiddleware, apiRouter);

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
