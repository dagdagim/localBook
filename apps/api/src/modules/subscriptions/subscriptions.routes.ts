import { Router } from 'express';
import { z } from 'zod';
import { subscriptionCheckoutSchema } from '@localbook/shared';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as subscriptionsService from './subscriptions.service.js';

export const subscriptionsRouter = Router();

subscriptionsRouter.get('/plans', async (_req, res, next) => {
  try {
    const plans = await subscriptionsService.listPlans();
    res.json({ success: true, data: plans });
  } catch (err) {
    next(err);
  }
});

subscriptionsRouter.use(authenticate, requireRole('BUSINESS_OWNER', 'ADMIN'));

subscriptionsRouter.get('/mine', async (req, res, next) => {
  try {
    const data = await subscriptionsService.getOwnerSubscription(req.user!.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

subscriptionsRouter.post(
  '/checkout',
  validate({ body: subscriptionCheckoutSchema }),
  async (req, res, next) => {
    try {
      const data = await subscriptionsService.createSubscriptionCheckout(
        req.user!.id,
        req.body.tier,
        req.body.billingInterval,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

subscriptionsRouter.post(
  '/verify-session',
  validate({ body: z.object({ sessionId: z.string().trim().min(5) }) }),
  async (req, res, next) => {
    try {
      const data = await subscriptionsService.verifySubscriptionCheckoutSession(
        req.body.sessionId,
        req.user!.id,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

subscriptionsRouter.post('/cancel', async (req, res, next) => {
  try {
    const data = await subscriptionsService.cancelOwnerSubscription(req.user!.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

subscriptionsRouter.post('/resume', async (req, res, next) => {
  try {
    const data = await subscriptionsService.resumeOwnerSubscription(req.user!.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

subscriptionsRouter.post('/portal', async (req, res, next) => {
  try {
    const data = await subscriptionsService.createBillingPortalSession(req.user!.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});
