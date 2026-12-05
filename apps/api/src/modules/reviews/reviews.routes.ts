import { Router } from 'express';
import { createReviewSchema, ownerReviewReplySchema } from '@localbook/shared';
import { prisma } from '../../config/database.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import { dispatchNotification } from '../notifications/notifications.service.js';

export const reviewsRouter = Router();

export async function recalculateBusinessRating(businessId: string) {
  const agg = await prisma.review.aggregate({
    where: { businessId, status: 'PUBLISHED' },
    _avg: { rating: true },
    _count: { id: true },
  });

  await prisma.business.update({
    where: { id: businessId },
    data: {
      averageRating: agg._avg.rating ? Math.round(agg._avg.rating * 10) / 10 : 0,
      reviewCount: agg._count.id,
    },
  });
}

reviewsRouter.get('/business/:businessId', async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 30);
    const where = { businessId: req.params.businessId!, status: 'PUBLISHED' as const };
    const [items, total] = await Promise.all([
      prisma.review.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          customer: { select: { id: true, name: true, avatarUrl: true } },
        },
      }),
      prisma.review.count({ where }),
    ]);

    res.json({ success: true, data: items, meta: buildPaginationMeta(page, limit, total) });
  } catch (err) {
    next(err);
  }
});

reviewsRouter.get(
  '/owner',
  authenticate,
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 30);
      const where = { business: { ownerId: req.user!.id } };
      const [items, total] = await Promise.all([
        prisma.review.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
          include: {
            customer: { select: { id: true, name: true, avatarUrl: true } },
            business: { select: { id: true, name: true, slug: true } },
            booking: { select: { referenceCode: true, bookingDate: true } },
          },
        }),
        prisma.review.count({ where }),
      ]);
      res.json({ success: true, data: items, meta: buildPaginationMeta(page, limit, total) });
    } catch (err) {
      next(err);
    }
  },
);

reviewsRouter.post(
  '/',
  authenticate,
  validate({ body: createReviewSchema }),
  async (req, res, next) => {
    try {
      const booking = await prisma.booking.findUnique({
        where: { id: req.body.bookingId },
        include: { business: true, review: true },
      });
      if (!booking) throw new NotFoundError('Booking not found');
      if (booking.customerId !== req.user!.id) {
        throw new ForbiddenError('Only the booking customer can leave a verified review');
      }
      if (booking.status !== 'COMPLETED') {
        throw new BadRequestError(
          'Reviews can only be submitted after your booking has been completed.',
          'BOOKING_NOT_COMPLETED',
        );
      }
      if (booking.review) {
        throw new BadRequestError('You have already reviewed this booking');
      }

      const review = await prisma.review.create({
        data: {
          bookingId: booking.id,
          businessId: booking.businessId,
          customerId: req.user!.id,
          rating: req.body.rating,
          title: req.body.title,
          comment: req.body.comment,
        },
        include: {
          customer: { select: { id: true, name: true, avatarUrl: true } },
        },
      });

      await recalculateBusinessRating(booking.businessId);

      await dispatchNotification({
        userId: booking.business.ownerId,
        type: 'REVIEW_RECEIVED',
        title: `New ${req.body.rating}-star Review on ${booking.business.name}`,
        titleAm: `በ ${booking.business.nameAm || booking.business.name} ላይ አዲስ የ ${req.body.rating} ኮከብ ግምገማ`,
        body: req.body.title,
        bodyAm: req.body.title,
        linkUrl: `/owner/reviews`,
      });

      res.status(201).json({ success: true, data: review });
    } catch (err) {
      next(err);
    }
  },
);

reviewsRouter.post(
  '/:id/reply',
  authenticate,
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  validate({ body: ownerReviewReplySchema }),
  async (req, res, next) => {
    try {
      const review = await prisma.review.findUnique({
        where: { id: req.params.id! },
        include: { business: true },
      });
      if (!review) throw new NotFoundError('Review not found');
      if (req.user!.role !== 'ADMIN' && review.business.ownerId !== req.user!.id) {
        throw new ForbiddenError('Not authorized to reply to this review');
      }

      const updated = await prisma.review.update({
        where: { id: review.id },
        data: {
          ownerReply: req.body.ownerReply,
          ownerRepliedAt: new Date(),
        },
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  },
);
