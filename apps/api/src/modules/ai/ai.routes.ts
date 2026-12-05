import { Router } from 'express';
import { aiChatSchema } from '@localbook/shared';
import { optionalAuth } from '../../middleware/auth.js';
import { aiLimiter } from '../../middleware/rateLimiter.js';
import { validate } from '../../middleware/validate.js';
import { runAskLocalBook } from './ai.service.js';

export const aiRouter = Router();

aiRouter.post(
  '/ask',
  aiLimiter,
  optionalAuth,
  validate({ body: aiChatSchema }),
  async (req, res, next) => {
    try {
      const result = await runAskLocalBook(req.body);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
);
