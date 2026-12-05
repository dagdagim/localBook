import { Router } from 'express';
import { contactInquirySchema } from '@localbook/shared';
import { prisma } from '../../config/database.js';
import { optionalAuth } from '../../middleware/auth.js';
import { apiLimiter } from '../../middleware/rateLimiter.js';
import { validate } from '../../middleware/validate.js';
import { sendEmail } from '../../utils/email.js';

export const contactRouter = Router();

contactRouter.post(
  '/',
  apiLimiter,
  optionalAuth,
  validate({ body: contactInquirySchema }),
  async (req, res, next) => {
    try {
      const inquiry = await prisma.contactInquiry.create({
        data: {
          userId: req.user?.id ?? null,
          name: req.body.name,
          email: req.body.email,
          subject: req.body.subject,
          message: req.body.message,
        },
      });

      await sendEmail({
        to: req.body.email,
        subject: `We received your inquiry: ${req.body.subject}`,
        heading: 'Support Request Received',
        bodyHtml: `<p>Thank you for reaching out to LocalBook, ${req.body.name}.</p><p>Your ticket reference is <strong>${inquiry.id.slice(0, 8).toUpperCase()}</strong>. Our concierge team replies within one business day.</p>`,
      });

      res.status(201).json({ success: true, data: inquiry });
    } catch (err) {
      next(err);
    }
  },
);
