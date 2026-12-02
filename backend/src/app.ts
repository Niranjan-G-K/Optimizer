import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { authRouter } from './routes/auth.js';
import { platformsRouter } from './routes/platforms.js';
import { productsRouter } from './routes/products.js';
import { cartRouter } from './routes/cart.js';
import { optimizeRouter } from './routes/optimize.js';
import { substitutionsRouter } from './routes/substitutions.js';
import { copilotRouter } from './routes/copilot.js';
import { ordersRouter } from './routes/orders.js';
import { optionalAuth } from './middleware/auth.js';

export function createApp() {
  const app = express();

  app.use(helmet());

  const allowedOrigins = (
    process.env.CORS_ORIGINS || 'http://127.0.0.1:5173,http://localhost:5173'
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow same-origin / server-to-server / supertest requests with no Origin header
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} not allowed by CORS`));
        }
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '256kb' }));

  const isTest = process.env.NODE_ENV === 'test';
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? 1000 : 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later.' },
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? 200 : 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts, please try again later.' },
  });

  app.use('/api', apiLimiter);
  app.use('/api/auth', authLimiter, authRouter);
  app.use('/api', optionalAuth);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'smartcart-backend' });
  });

  app.use('/api/platforms', platformsRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/cart', cartRouter);
  app.use('/api/optimize', optimizeRouter);
  app.use('/api/substitutions', substitutionsRouter);
  app.use('/api/copilot', copilotRouter);
  app.use('/api/orders', ordersRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  app.use(
    (
      err: Error & { status?: number; type?: string },
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (err.type === 'entity.parse.failed') {
        res.status(400).json({ error: 'Malformed JSON request body' });
        return;
      }
      if (err.message?.includes('not allowed by CORS')) {
        res.status(403).json({ error: err.message });
        return;
      }
      console.error('[API Error]', err);
      res.status(err.status ?? 500).json({
        error: err.message || 'Internal Server Error',
      });
    },
  );

  return app;
}
