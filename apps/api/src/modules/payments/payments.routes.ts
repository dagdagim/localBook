import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { parsePagination } from '../../utils/pagination.js';
import * as paymentsService from './payments.service.js';

export const paymentsRouter = Router();

paymentsRouter.use(authenticate);

paymentsRouter.post(
  '/checkout',
  validate({ body: z.object({ bookingId: z.string().uuid() }) }),
  async (req, res, next) => {
    try {
      const data = await paymentsService.createBookingCheckoutSession(
        req.body.bookingId,
        req.user!.id,
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

paymentsRouter.post(
  '/verify-session',
  validate({ body: z.object({ sessionId: z.string().trim().min(5) }) }),
  async (req, res, next) => {
    try {
      const data = await paymentsService.verifyBookingCheckoutSession(
        req.body.sessionId,
        req.user!.id,
        req.user!.role,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

paymentsRouter.get('/mine', async (req, res, next) => {
  try {
    const { page, limit } = parsePagination(req.query as Record<string, unknown>);
    const result = await paymentsService.listCustomerPayments(req.user!.id, page, limit);
    res.json({ success: true, data: result.items, meta: result.meta });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.get('/owner', requireRole('BUSINESS_OWNER', 'ADMIN'), async (req, res, next) => {
  try {
    const result = await paymentsService.listOwnerPayments(
      req.user!.id,
      req.query as Record<string, unknown>,
    );
    res.json({
      success: true,
      data: { items: result.items, summary: result.summary },
      meta: result.meta,
    });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.post(
  '/:id/refund',
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  validate({
    body: z.object({
      amountCents: z.number().int().positive().optional(),
      reason: z.string().trim().max(300).optional(),
    }),
  }),
  async (req, res, next) => {
    try {
      const data = await paymentsService.refundPayment(
        req.params.id!,
        req.user!.id,
        req.user!.role,
        req.body.amountCents,
        req.body.reason,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);
