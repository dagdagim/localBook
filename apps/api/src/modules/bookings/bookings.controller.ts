import type { NextFunction, Request, Response } from 'express';
import { BadRequestError } from '../../utils/errors.js';
import * as bookingsService from './bookings.service.js';

export async function getSlots(req: Request, res: Response, next: NextFunction) {
  try {
    const { businessId, serviceId, date } = req.query as Record<string, string | undefined>;
    if (!businessId || !serviceId || !date) {
      throw new BadRequestError('businessId, serviceId, and date (YYYY-MM-DD) are required');
    }
    const data = await bookingsService.getAvailableSlots(businessId, serviceId, date);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingsService.createBooking(req.user!.id, req.body);
    res.status(201).json({ success: true, data: booking });
  } catch (err) {
    next(err);
  }
}

export async function myBookings(req: Request, res: Response, next: NextFunction) {
  try {
    const { status, page, limit } = req.query as Record<string, string | undefined>;
    const result = await bookingsService.listCustomerBookings(req.user!.id, {
      status,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 15,
    });
    res.json({ success: true, data: result.items, meta: result.meta });
  } catch (err) {
    next(err);
  }
}

export async function ownerBookings(req: Request, res: Response, next: NextFunction) {
  try {
    const { businessId, status, page, limit } = req.query as Record<string, string | undefined>;
    const result = await bookingsService.listOwnerBookings(req.user!.id, {
      businessId,
      status,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
    res.json({ success: true, data: result.items, meta: result.meta });
  } catch (err) {
    next(err);
  }
}

export async function detail(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingsService.getBookingDetail(
      req.params.id!,
      req.user!.id,
      req.user!.role,
    );
    res.json({ success: true, data: booking });
  } catch (err) {
    next(err);
  }
}

export async function cancel(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingsService.cancelBooking(
      req.params.id!,
      req.user!.id,
      req.user!.role,
      req.body.reason,
    );
    res.json({ success: true, data: booking });
  } catch (err) {
    next(err);
  }
}

export async function reschedule(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingsService.rescheduleBooking(
      req.params.id!,
      req.user!.id,
      req.user!.role,
      req.body,
    );
    res.json({ success: true, data: booking });
  } catch (err) {
    next(err);
  }
}

export async function ownerUpdateStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const booking = await bookingsService.updateOwnerBookingStatus(
      req.params.id!,
      req.user!.id,
      req.user!.role,
      req.body,
    );
    res.json({ success: true, data: booking });
  } catch (err) {
    next(err);
  }
}

export async function dispatchReminders(_req: Request, res: Response, next: NextFunction) {
  try {
    const result = await bookingsService.sendUpcomingBookingReminders();
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}
