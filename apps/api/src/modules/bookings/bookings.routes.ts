import { Router } from 'express';
import {
  cancelBookingSchema,
  createBookingSchema,
  ownerBookingStatusSchema,
  rescheduleBookingSchema,
} from '@localbook/shared';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as bookingsController from './bookings.controller.js';

export const bookingsRouter = Router();

// Public availability slot check
bookingsRouter.get('/slots', bookingsController.getSlots);

bookingsRouter.use(authenticate);

bookingsRouter.post('/', validate({ body: createBookingSchema }), bookingsController.create);
bookingsRouter.get('/mine', bookingsController.myBookings);
bookingsRouter.get(
  '/owner',
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  bookingsController.ownerBookings,
);
bookingsRouter.post(
  '/reminders/dispatch',
  requireRole('ADMIN'),
  bookingsController.dispatchReminders,
);
bookingsRouter.get('/:id', bookingsController.detail);
bookingsRouter.post('/:id/cancel', validate({ body: cancelBookingSchema }), bookingsController.cancel);
bookingsRouter.post(
  '/:id/reschedule',
  validate({ body: rescheduleBookingSchema }),
  bookingsController.reschedule,
);
bookingsRouter.patch(
  '/:id/status',
  requireRole('BUSINESS_OWNER', 'ADMIN'),
  validate({ body: ownerBookingStatusSchema }),
  bookingsController.ownerUpdateStatus,
);
