import { Router } from 'express';
import { z } from 'zod';
import {
  adminBusinessModerationSchema,
  adminReviewModerationSchema,
  adminUserUpdateSchema,
  createCategorySchema,
  updateCategorySchema,
} from '@localbook/shared';
import { prisma } from '../../config/database.js';
import { authenticate, requireAdminPermission, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { recordAuditLog } from '../../utils/audit.js';
import * as adminService from './admin.service.js';

export const adminRouter = Router();

adminRouter.use(authenticate, requireRole('ADMIN'));

adminRouter.get('/overview', async (_req, res, next) => {
  try {
    const data = await adminService.getAdminOverview();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

adminRouter.get(
  '/businesses',
  requireAdminPermission('MANAGE_BUSINESSES'),
  async (req, res, next) => {
    try {
      const result = await adminService.listAdminBusinesses(req.query as Record<string, unknown>);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/businesses/:id/moderate',
  requireAdminPermission('MANAGE_BUSINESSES'),
  validate({ body: adminBusinessModerationSchema }),
  async (req, res, next) => {
    try {
      const data = await adminService.moderateBusiness(
        req.params.id!,
        req.user!.id,
        req.body,
        req.ip,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/users', requireAdminPermission('MANAGE_USERS'), async (req, res, next) => {
  try {
    const result = await adminService.listAdminUsers(req.query as Record<string, unknown>);
    res.json({ success: true, data: result.items, meta: result.meta });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/users/:id',
  requireAdminPermission('MANAGE_USERS'),
  validate({ body: adminUserUpdateSchema }),
  async (req, res, next) => {
    try {
      const data = await adminService.updateAdminUser(
        req.params.id!,
        req.user!.id,
        req.body,
        req.ip,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  '/categories',
  requireAdminPermission('MANAGE_CATEGORIES'),
  async (_req, res, next) => {
    try {
      const items = await prisma.category.findMany({
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        include: {
          parent: { select: { id: true, name: true } },
          _count: { select: { businesses: true, children: true } },
        },
      });
      res.json({ success: true, data: items });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.post(
  '/categories',
  requireAdminPermission('MANAGE_CATEGORIES'),
  validate({ body: createCategorySchema }),
  async (req, res, next) => {
    try {
      const cat = await prisma.category.create({ data: req.body });
      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: 'ADMIN',
        action: 'CATEGORY_CREATED',
        entityType: 'Category',
        entityId: cat.id,
        ipAddress: req.ip,
      });
      res.status(201).json({ success: true, data: cat });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.patch(
  '/categories/:id',
  requireAdminPermission('MANAGE_CATEGORIES'),
  validate({ body: updateCategorySchema }),
  async (req, res, next) => {
    try {
      const cat = await prisma.category.update({
        where: { id: req.params.id! },
        data: req.body,
      });
      res.json({ success: true, data: cat });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.delete(
  '/categories/:id',
  requireAdminPermission('MANAGE_CATEGORIES'),
  async (req, res, next) => {
    try {
      await prisma.category.update({
        where: { id: req.params.id! },
        data: { isActive: false },
      });
      res.json({ success: true, data: { message: 'Category deactivated' } });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/bookings', requireAdminPermission('MANAGE_BOOKINGS'), async (req, res, next) => {
  try {
    const result = await adminService.listAllAdminBookings(req.query as Record<string, unknown>);
    res.json({ success: true, data: result.items, meta: result.meta });
  } catch (err) {
    next(err);
  }
});

adminRouter.get(
  '/transactions',
  requireAdminPermission('MANAGE_FINANCE'),
  async (req, res, next) => {
    try {
      const result = await adminService.listAdminTransactions(req.query as Record<string, unknown>);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  '/subscriptions',
  requireAdminPermission('MANAGE_FINANCE'),
  async (req, res, next) => {
    try {
      const result = await adminService.listAdminSubscriptions(req.query as Record<string, unknown>);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/reviews', requireAdminPermission('MANAGE_REVIEWS'), async (req, res, next) => {
  try {
    const result = await adminService.listAdminReviews(req.query as Record<string, unknown>);
    res.json({ success: true, data: result.items, meta: result.meta });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/reviews/:id',
  requireAdminPermission('MANAGE_REVIEWS'),
  validate({ body: adminReviewModerationSchema }),
  async (req, res, next) => {
    try {
      const data = await adminService.moderateReview(
        req.params.id!,
        req.user!.id,
        req.body,
        req.ip,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  '/audit-logs',
  requireAdminPermission('VIEW_AUDIT_LOGS'),
  async (req, res, next) => {
    try {
      const result = await adminService.listAuditLogs(req.query as Record<string, unknown>);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get(
  '/settings',
  requireAdminPermission('MANAGE_SETTINGS'),
  async (_req, res, next) => {
    try {
      const settings = await prisma.platformSetting.findMany({ orderBy: { key: 'asc' } });
      res.json({ success: true, data: settings });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.put(
  '/settings',
  requireAdminPermission('MANAGE_SETTINGS'),
  validate({
    body: z.object({
      settings: z.array(
        z.object({
          key: z.string().min(1).max(80),
          value: z.unknown(),
          description: z.string().max(300).optional(),
        }),
      ),
    }),
  }),
  async (req, res, next) => {
    try {
      const updated = await prisma.$transaction(
        req.body.settings.map((s: { key: string; value: unknown; description?: string }) =>
          prisma.platformSetting.upsert({
            where: { key: s.key },
            update: { value: s.value as never, updatedById: req.user!.id },
            create: {
              key: s.key,
              value: s.value as never,
              description: s.description ?? null,
              updatedById: req.user!.id,
            },
          }),
        ),
      );
      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: 'ADMIN',
        action: 'PLATFORM_SETTINGS_UPDATED',
        entityType: 'PlatformSetting',
        entityId: 'global',
        details: { keys: req.body.settings.map((s: { key: string }) => s.key) },
        ipAddress: req.ip,
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  },
);

adminRouter.get('/reports/summary', async (_req, res, next) => {
  try {
    const data = await adminService.getAdminReportsSummary();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/inquiries/:id', async (req, res, next) => {
  try {
    const status = req.body?.status === 'RESOLVED' ? 'RESOLVED' : 'OPEN';
    const inquiry = await prisma.contactInquiry.update({
      where: { id: req.params.id! },
      data: { status },
    });
    res.json({ success: true, data: inquiry });
  } catch (err) {
    next(err);
  }
});
