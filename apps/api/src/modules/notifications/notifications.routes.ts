import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import * as notificationsService from './notifications.service.js';

export const notificationsRouter = Router();

notificationsRouter.use(authenticate);

notificationsRouter.get('/', async (req, res, next) => {
  try {
    const { page, limit } = parsePagination(req.query as Record<string, unknown>, 50);
    const result = await notificationsService.listUserNotifications(req.user!.id, page, limit);
    res.json({
      success: true,
      data: {
        items: result.items,
        unreadCount: result.unreadCount,
      },
      meta: buildPaginationMeta(page, limit, result.total),
    });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/:id/read', async (req, res, next) => {
  try {
    await notificationsService.markNotificationRead(req.user!.id, req.params.id!);
    res.json({ success: true, data: { message: 'Notification marked as read' } });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post('/read-all', async (req, res, next) => {
  try {
    await notificationsService.markAllNotificationsRead(req.user!.id);
    res.json({ success: true, data: { message: 'All notifications marked as read' } });
  } catch (err) {
    next(err);
  }
});
