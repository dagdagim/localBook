import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import path from 'path';
import { pinoHttp } from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { corsOrigins, env } from './config/env.js';
import { logger } from './config/logger.js';
import { swaggerSpec } from './config/swagger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { uploadRoot } from './middleware/upload.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { aiRouter } from './modules/ai/ai.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { bookingsRouter } from './modules/bookings/bookings.routes.js';
import { businessesRouter } from './modules/businesses/businesses.routes.js';
import { categoriesRouter } from './modules/categories/categories.routes.js';
import { contactRouter } from './modules/contact/contact.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { ownerRouter } from './modules/owner/owner.routes.js';
import { paymentsRouter } from './modules/payments/payments.routes.js';
import { webhooksRouter } from './modules/payments/webhooks.routes.js';
import { reviewsRouter } from './modules/reviews/reviews.routes.js';
import { subscriptionsRouter } from './modules/subscriptions/subscriptions.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { NotFoundError } from './utils/errors.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    }),
  );

  if (env.NODE_ENV !== 'test') {
    app.use(pinoHttp({ logger }));
  }

  // Stripe webhook MUST receive unparsed raw buffer before express.json()
  app.use('/api/v1/webhooks', webhooksRouter);

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser());
  app.use('/api', apiLimiter);

  // Serve safe uploaded images
  app.use('/uploads', express.static(uploadRoot));

  // Health probe
  app.get('/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        service: 'localbook-api',
        environment: env.NODE_ENV,
        timestamp: new Date().toISOString(),
      },
    });
  });

  // Swagger / OpenAPI Documentation
  app.get('/api/docs.json', (_req, res) => res.json(swaggerSpec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  // Versioned API routes
  const v1 = express.Router();
  v1.use('/auth', authRouter);
  v1.use('/users', usersRouter);
  v1.use('/categories', categoriesRouter);
  v1.use('/businesses', businessesRouter);
  v1.use('/bookings', bookingsRouter);
  v1.use('/payments', paymentsRouter);
  v1.use('/subscriptions', subscriptionsRouter);
  v1.use('/reviews', reviewsRouter);
  v1.use('/notifications', notificationsRouter);
  v1.use('/owner', ownerRouter);
  v1.use('/admin', adminRouter);
  v1.use('/ai', aiRouter);
  v1.use('/contact', contactRouter);

  app.use('/api/v1', v1);

  app.use((req, _res, next) => {
    next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
  });

  app.use(errorHandler);

  return app;
}
