import { Router } from 'express';
import {
  onboardingSchema,
  registerFcmTokenSchema,
  updateProfileSchema,
} from '@localbook/shared';
import { prisma } from '../../config/database.js';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { NotFoundError } from '../../utils/errors.js';

export const usersRouter = Router();

usersRouter.use(authenticate);

usersRouter.patch('/profile', validate({ body: updateProfileSchema }), async (req, res, next) => {
  try {
    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: req.body,
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        avatarUrl: true,
        role: true,
        preferredLanguage: true,
        onboardingCompleted: true,
        interests: true,
        emailVerifiedAt: true,
      },
    });
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/onboarding', validate({ body: onboardingSchema }), async (req, res, next) => {
  try {
    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        preferredLanguage: req.body.preferredLanguage,
        phone: req.body.phone,
        interests: req.body.interests ?? [],
        onboardingCompleted: true,
      },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        preferredLanguage: true,
        onboardingCompleted: true,
        interests: true,
      },
    });
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/fcm-token', validate({ body: registerFcmTokenSchema }), async (req, res, next) => {
  try {
    const record = await prisma.fcmToken.upsert({
      where: { token: req.body.token },
      update: { userId: req.user!.id, deviceLabel: req.body.deviceLabel ?? null },
      create: {
        userId: req.user!.id,
        token: req.body.token,
        deviceLabel: req.body.deviceLabel ?? null,
      },
    });
    res.status(201).json({ success: true, data: record });
  } catch (err) {
    next(err);
  }
});

usersRouter.get('/favorites', async (req, res, next) => {
  try {
    const favorites = await prisma.favorite.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      include: {
        business: {
          include: {
            category: true,
            photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 3 },
            services: { where: { isActive: true }, orderBy: { priceCents: 'asc' }, take: 3 },
          },
        },
      },
    });
    res.json({ success: true, data: favorites.map((f) => f.business) });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/favorites/:businessId', async (req, res, next) => {
  try {
    const business = await prisma.business.findUnique({ where: { id: req.params.businessId! } });
    if (!business) throw new NotFoundError('Business not found');

    const existing = await prisma.favorite.findUnique({
      where: {
        userId_businessId: { userId: req.user!.id, businessId: business.id },
      },
    });

    if (existing) {
      await prisma.favorite.delete({ where: { id: existing.id } });
      res.json({ success: true, data: { favorited: false } });
      return;
    }

    await prisma.favorite.create({
      data: { userId: req.user!.id, businessId: business.id },
    });
    res.status(201).json({ success: true, data: { favorited: true } });
  } catch (err) {
    next(err);
  }
});

usersRouter.get('/recently-viewed', async (req, res, next) => {
  try {
    const recent = await prisma.recentlyViewed.findMany({
      where: { userId: req.user!.id },
      orderBy: { viewedAt: 'desc' },
      take: 8,
      include: {
        business: {
          include: {
            category: true,
            photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 2 },
            services: { where: { isActive: true }, orderBy: { priceCents: 'asc' }, take: 1 },
          },
        },
      },
    });
    res.json({
      success: true,
      data: recent.map((r) => r.business).filter((b) => b.status === 'APPROVED'),
    });
  } catch (err) {
    next(err);
  }
});
