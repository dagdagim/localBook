import crypto from 'crypto';
import type { BookingStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { recordAuditLog } from '../../utils/audit.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/errors.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import { dispatchNotification } from '../notifications/notifications.service.js';

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60)
    .toString()
    .padStart(2, '0');
  const m = (totalMinutes % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

function buildDateTimeUtc(dateStr: string, timeStr: string): Date {
  return new Date(`${dateStr}T${timeStr}:00.000Z`);
}

function generateReferenceCode(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `LB-${year}-${suffix}`;
}

export interface AvailableSlotItem {
  startTime: string;
  endTime: string;
  capacity: number;
  bookedCount: number;
  remainingCapacity: number;
  available: boolean;
}

export async function calculateAvailableSlots(
  db: Prisma.TransactionClient | typeof prisma,
  businessId: string,
  serviceId: string,
  bookingDate: string,
): Promise<{ isClosed: boolean; slots: AvailableSlotItem[] }> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(bookingDate)) {
    throw new BadRequestError('Invalid date format. Expected YYYY-MM-DD');
  }

  const business = await db.business.findUnique({
    where: { id: businessId },
    include: {
      openingHours: true,
      availabilitySlots: true,
      services: { where: { id: serviceId, isActive: true } },
    },
  });

  if (!business || business.status !== 'APPROVED') {
    throw new NotFoundError('Approved business not found');
  }

  const service = business.services[0];
  if (!service) {
    throw new NotFoundError('Service not found or inactive');
  }

  const targetDateObj = new Date(`${bookingDate}T00:00:00.000Z`);
  const dayOfWeek = targetDateObj.getUTCDay();

  const opening = business.openingHours.find((oh) => oh.dayOfWeek === dayOfWeek);
  if (!opening || opening.isClosed) {
    return { isClosed: true, slots: [] };
  }

  const openMin = timeToMinutes(opening.openTime);
  const closeMin = timeToMinutes(opening.closeTime);
  const duration = service.durationMinutes;
  if (closeMin - openMin < duration) {
    return { isClosed: false, slots: [] };
  }

  const dateRules = business.availabilitySlots.filter(
    (r) =>
      r.specificDate &&
      r.specificDate.toISOString().slice(0, 10) === bookingDate &&
      (r.serviceId === null || r.serviceId === serviceId),
  );
  const weeklyRules = business.availabilitySlots.filter(
    (r) =>
      r.specificDate === null &&
      r.dayOfWeek === dayOfWeek &&
      (r.serviceId === null || r.serviceId === serviceId),
  );

  // If a full-day blackout rule exists
  const fullDayBlocked = dateRules.some(
    (r) => r.isBlocked && timeToMinutes(r.startTime) <= openMin && timeToMinutes(r.endTime) >= closeMin,
  );
  if (fullDayBlocked) {
    return { isClosed: true, slots: [] };
  }

  const existingBookings = await db.booking.findMany({
    where: {
      businessId,
      bookingDate,
      status: { in: ['PENDING', 'CONFIRMED'] },
    },
    select: {
      id: true,
      serviceId: true,
      startTime: true,
      endTime: true,
    },
  });

  const step = duration < 30 ? 15 : 30;
  const now = new Date();
  const slots: AvailableSlotItem[] = [];

  for (let start = openMin; start + duration <= closeMin; start += step) {
    const end = start + duration;
    const startTime = minutesToTime(start);
    const endTime = minutesToTime(end);
    const slotStartAt = buildDateTimeUtc(bookingDate, startTime);

    // Prevent booking in the past (with 15 min buffer)
    if (slotStartAt.getTime() < now.getTime() - 15 * 60 * 1000) {
      continue;
    }

    const matchingDateBlock = dateRules.some(
      (r) => r.isBlocked && start < timeToMinutes(r.endTime) && end > timeToMinutes(r.startTime),
    );
    const matchingWeeklyBlock = weeklyRules.some(
      (r) => r.isBlocked && start < timeToMinutes(r.endTime) && end > timeToMinutes(r.startTime),
    );
    if (matchingDateBlock || matchingWeeklyBlock) {
      continue;
    }

    const overrideCap =
      dateRules.find(
        (r) => !r.isBlocked && start >= timeToMinutes(r.startTime) && end <= timeToMinutes(r.endTime),
      )?.capacity ??
      weeklyRules.find(
        (r) => !r.isBlocked && start >= timeToMinutes(r.startTime) && end <= timeToMinutes(r.endTime),
      )?.capacity;

    const effectiveCapacity = overrideCap ?? service.capacity;

    const overlappingCount = existingBookings.filter((b) => {
      const bStart = timeToMinutes(b.startTime);
      const bEnd = timeToMinutes(b.endTime);
      // If business has service-level concurrency, match serviceId; if capacity is shared across same service
      return b.serviceId === serviceId && start < bEnd && end > bStart;
    }).length;

    const remainingCapacity = Math.max(0, effectiveCapacity - overlappingCount);

    slots.push({
      startTime,
      endTime,
      capacity: effectiveCapacity,
      bookedCount: overlappingCount,
      remainingCapacity,
      available: remainingCapacity > 0,
    });
  }

  return { isClosed: false, slots };
}

export async function getAvailableSlots(businessId: string, serviceId: string, bookingDate: string) {
  return calculateAvailableSlots(prisma, businessId, serviceId, bookingDate);
}

export async function createBooking(
  customerId: string,
  input: {
    businessId: string;
    serviceId: string;
    bookingDate: string;
    startTime: string;
    guestCount: number;
    customerNotes?: string;
    payNow: boolean;
  },
) {
  const result = await prisma.$transaction(async (tx) => {
    // Acquire transaction-scoped advisory lock per business+date to guarantee zero double bookings
    const lockKey = `${input.businessId}:${input.bookingDate}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

    const service = await tx.service.findFirst({
      where: { id: input.serviceId, businessId: input.businessId, isActive: true },
      include: {
        business: {
          select: {
            id: true,
            ownerId: true,
            name: true,
            nameAm: true,
            slug: true,
            status: true,
          },
        },
      },
    });

    if (!service || service.business.status !== 'APPROVED') {
      throw new NotFoundError('Bookable service not found');
    }

    const { isClosed, slots } = await calculateAvailableSlots(
      tx,
      input.businessId,
      input.serviceId,
      input.bookingDate,
    );

    if (isClosed) {
      throw new ConflictError('This business is closed on the selected date.', 'BUSINESS_CLOSED');
    }

    const chosenSlot = slots.find((s) => s.startTime === input.startTime);
    if (!chosenSlot || !chosenSlot.available) {
      throw new ConflictError(
        'Selected time slot is no longer available. Please choose another time.',
        'SLOT_UNAVAILABLE',
      );
    }

    const startAt = buildDateTimeUtc(input.bookingDate, chosenSlot.startTime);
    const endAt = buildDateTimeUtc(input.bookingDate, chosenSlot.endTime);

    const isZeroCost = service.priceCents === 0;
    const status: BookingStatus = isZeroCost ? 'CONFIRMED' : 'PENDING';
    const paymentStatus = isZeroCost ? 'PAID' : 'UNPAID';

    const booking = await tx.booking.create({
      data: {
        referenceCode: generateReferenceCode(),
        customerId,
        businessId: input.businessId,
        serviceId: input.serviceId,
        bookingDate: input.bookingDate,
        startTime: chosenSlot.startTime,
        endTime: chosenSlot.endTime,
        startAt,
        endAt,
        guestCount: input.guestCount,
        totalAmountCents: service.priceCents,
        currency: service.currency,
        status,
        paymentStatus,
        customerNotes: input.customerNotes ?? null,
      },
      include: {
        business: { select: { id: true, name: true, nameAm: true, slug: true, ownerId: true, city: true, addressLine1: true } },
        service: { select: { id: true, name: true, nameAm: true, durationMinutes: true, priceCents: true, currency: true } },
        customer: { select: { id: true, name: true, email: true } },
      },
    });

    await tx.business.update({
      where: { id: input.businessId },
      data: { bookingCount: { increment: 1 } },
    });

    return booking;
  });

  // Dispatch notifications asynchronously after transaction commits
  await Promise.all([
    dispatchNotification({
      userId: customerId,
      type: result.status === 'CONFIRMED' ? 'BOOKING_CONFIRMED' : 'SYSTEM',
      title:
        result.status === 'CONFIRMED'
          ? `Booking Confirmed (${result.referenceCode})`
          : `Booking Created (${result.referenceCode})`,
      titleAm:
        result.status === 'CONFIRMED'
          ? `ቦታ ማስያዝ ተረጋግጧል (${result.referenceCode})`
          : `ቦታ ማስያዝ ተፈጥሯል (${result.referenceCode})`,
      body: `${result.service.name} at ${result.business.name} on ${result.bookingDate} at ${result.startTime}.`,
      bodyAm: `በ ${result.business.nameAm || result.business.name} ለ ${result.service.nameAm || result.service.name} በ ${result.bookingDate} ከሰዓት ${result.startTime}።`,
      linkUrl: `/account/bookings`,
      metadata: { bookingId: result.id, referenceCode: result.referenceCode },
    }),
    dispatchNotification({
      userId: result.business.ownerId,
      type: 'NEW_BOOKING_ALERT',
      title: `New Booking: ${result.referenceCode}`,
      titleAm: `አዲስ ቦታ ማስያዝ: ${result.referenceCode}`,
      body: `${result.customer.name} booked ${result.service.name} for ${result.bookingDate} at ${result.startTime}.`,
      bodyAm: `${result.customer.name} ለ ${result.bookingDate} በ ${result.startTime} ${result.service.nameAm || result.service.name} አስይዘዋል።`,
      linkUrl: `/owner/bookings`,
      metadata: { bookingId: result.id, referenceCode: result.referenceCode },
    }),
  ]);

  return result;
}

export async function listCustomerBookings(
  customerId: string,
  filters: { status?: string; page?: number; limit?: number },
) {
  const { page, limit, skip } = parsePagination(filters as Record<string, unknown>, 50);
  const where: Prisma.BookingWhereInput = { customerId };
  if (filters.status) {
    where.status = filters.status as BookingStatus;
  }

  const [items, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      orderBy: [{ bookingDate: 'desc' }, { startTime: 'desc' }],
      skip,
      take: limit,
      include: {
        business: {
          select: {
            id: true,
            name: true,
            nameAm: true,
            slug: true,
            city: true,
            neighborhood: true,
            addressLine1: true,
            cancellationPolicyHours: true,
            reschedulePolicyHours: true,
            photos: { where: { isCover: true }, take: 1 },
          },
        },
        service: true,
        payment: true,
        review: true,
      },
    }),
    prisma.booking.count({ where }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function getBookingDetail(bookingId: string, userId: string, userRole: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      business: {
        include: { photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 3 } },
      },
      service: true,
      payment: true,
      review: true,
      customer: { select: { id: true, name: true, email: true, phone: true } },
    },
  });

  if (!booking) throw new NotFoundError('Booking not found');
  if (
    userRole !== 'ADMIN' &&
    booking.customerId !== userId &&
    booking.business.ownerId !== userId
  ) {
    throw new ForbiddenError('Access denied to this booking');
  }

  return booking;
}

export async function cancelBooking(
  bookingId: string,
  userId: string,
  userRole: string,
  reason: string,
) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { business: true, service: true, payment: true },
  });

  if (!booking) throw new NotFoundError('Booking not found');

  const isOwnerOrAdmin = userRole === 'ADMIN' || booking.business.ownerId === userId;
  if (!isOwnerOrAdmin && booking.customerId !== userId) {
    throw new ForbiddenError('Not authorized to cancel this booking');
  }

  if (booking.status === 'CANCELLED' || booking.status === 'COMPLETED') {
    throw new BadRequestError(`Cannot cancel a booking that is already ${booking.status}`);
  }

  if (!isOwnerOrAdmin) {
    const hoursUntil = (booking.startAt.getTime() - Date.now()) / (1000 * 60 * 60);
    if (hoursUntil < booking.business.cancellationPolicyHours) {
      throw new BadRequestError(
        `This venue requires cancellations at least ${booking.business.cancellationPolicyHours} hours before the appointment.`,
        'CANCELLATION_WINDOW_PASSED',
      );
    }
  }

  const updated = await prisma.booking.update({
    where: { id: bookingId },
    data: {
      status: 'CANCELLED',
      cancellationReason: reason,
      cancelledAt: new Date(),
    },
    include: { business: true, service: true },
  });

  await Promise.all([
    dispatchNotification({
      userId: booking.customerId,
      type: 'BOOKING_CANCELLED',
      title: `Booking Cancelled (${booking.referenceCode})`,
      titleAm: `ቦታ ማስያዝ ተሰርዟል (${booking.referenceCode})`,
      body: `Your reservation for ${booking.service.name} at ${booking.business.name} on ${booking.bookingDate} was cancelled. Reason: ${reason}`,
      bodyAm: `በ ${booking.business.nameAm || booking.business.name} ለ ${booking.bookingDate} የነበረው ቦታ ማስያዝ ተሰርዟል።`,
      linkUrl: `/account/bookings`,
    }),
    dispatchNotification({
      userId: booking.business.ownerId,
      type: 'BOOKING_CANCELLED',
      title: `Booking Cancelled: ${booking.referenceCode}`,
      titleAm: `ቦታ ማስያዝ ተሰርዟል: ${booking.referenceCode}`,
      body: `Reservation on ${booking.bookingDate} at ${booking.startTime} was cancelled. Reason: ${reason}`,
      bodyAm: `ለ ${booking.bookingDate} በ ${booking.startTime} የነበረው ቦታ ማስያዝ ተሰርዟል።`,
      linkUrl: `/owner/bookings`,
    }),
  ]);

  await recordAuditLog({
    actorId: userId,
    actorRole: userRole,
    action: 'BOOKING_CANCELLED',
    entityType: 'Booking',
    entityId: booking.id,
    details: { reason },
  });

  return updated;
}

export async function rescheduleBooking(
  bookingId: string,
  userId: string,
  userRole: string,
  input: { bookingDate: string; startTime: string; reason?: string },
) {
  const existing = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { business: true, service: true },
  });

  if (!existing) throw new NotFoundError('Booking not found');
  const isOwnerOrAdmin = userRole === 'ADMIN' || existing.business.ownerId === userId;
  if (!isOwnerOrAdmin && existing.customerId !== userId) {
    throw new ForbiddenError('Not authorized to reschedule this booking');
  }

  if (existing.status === 'CANCELLED' || existing.status === 'COMPLETED') {
    throw new BadRequestError(`Cannot reschedule a ${existing.status} booking`);
  }

  if (!isOwnerOrAdmin) {
    const hoursUntil = (existing.startAt.getTime() - Date.now()) / (1000 * 60 * 60);
    if (hoursUntil < existing.business.reschedulePolicyHours) {
      throw new BadRequestError(
        `This venue requires rescheduling at least ${existing.business.reschedulePolicyHours} hours prior.`,
        'RESCHEDULE_WINDOW_PASSED',
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const lockKey = `${existing.businessId}:${input.bookingDate}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

    const { slots } = await calculateAvailableSlots(
      tx,
      existing.businessId,
      existing.serviceId,
      input.bookingDate,
    );

    const chosenSlot = slots.find((s) => s.startTime === input.startTime);
    if (!chosenSlot || !chosenSlot.available) {
      throw new ConflictError('Target time slot is not available', 'SLOT_UNAVAILABLE');
    }

    return tx.booking.update({
      where: { id: bookingId },
      data: {
        bookingDate: input.bookingDate,
        startTime: chosenSlot.startTime,
        endTime: chosenSlot.endTime,
        startAt: buildDateTimeUtc(input.bookingDate, chosenSlot.startTime),
        endAt: buildDateTimeUtc(input.bookingDate, chosenSlot.endTime),
        rescheduledFromId: existing.id,
        reminderSentAt: null,
      },
      include: { business: true, service: true },
    });
  });

  await Promise.all([
    dispatchNotification({
      userId: existing.customerId,
      type: 'BOOKING_RESCHEDULED',
      title: `Booking Rescheduled (${existing.referenceCode})`,
      titleAm: `የቦታ ማስያዝ ጊዜ ተቀይሯል (${existing.referenceCode})`,
      body: `Moved to ${updated.bookingDate} at ${updated.startTime} at ${existing.business.name}.`,
      bodyAm: `ወደ ${updated.bookingDate} ከሰዓት ${updated.startTime} ተቀይሯል።`,
      linkUrl: `/account/bookings`,
    }),
    dispatchNotification({
      userId: existing.business.ownerId,
      type: 'BOOKING_RESCHEDULED',
      title: `Booking Rescheduled: ${existing.referenceCode}`,
      titleAm: `የቦታ ማስያዝ ጊዜ ተቀይሯል: ${existing.referenceCode}`,
      body: `Rescheduled to ${updated.bookingDate} at ${updated.startTime}.`,
      bodyAm: `ወደ ${updated.bookingDate} በ ${updated.startTime} ተቀይሯል።`,
      linkUrl: `/owner/bookings`,
    }),
  ]);

  return updated;
}

export async function listOwnerBookings(
  ownerId: string,
  filters: { businessId?: string; status?: string; page?: number; limit?: number },
) {
  const { page, limit, skip } = parsePagination(filters as Record<string, unknown>, 50);
  const where: Prisma.BookingWhereInput = {
    business: {
      ownerId,
      ...(filters.businessId ? { id: filters.businessId } : {}),
    },
    ...(filters.status ? { status: filters.status as BookingStatus } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      orderBy: [{ bookingDate: 'desc' }, { startTime: 'desc' }],
      skip,
      take: limit,
      include: {
        customer: { select: { id: true, name: true, email: true, phone: true } },
        business: { select: { id: true, name: true, slug: true } },
        service: { select: { id: true, name: true, durationMinutes: true, priceCents: true } },
        payment: true,
      },
    }),
    prisma.booking.count({ where }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function updateOwnerBookingStatus(
  bookingId: string,
  ownerId: string,
  userRole: string,
  input: { status: BookingStatus; ownerNotes?: string; cancellationReason?: string },
) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { business: true, service: true },
  });
  if (!booking) throw new NotFoundError('Booking not found');
  if (userRole !== 'ADMIN' && booking.business.ownerId !== ownerId) {
    throw new ForbiddenError('You do not own this business booking');
  }

  const updated = await prisma.booking.update({
    where: { id: bookingId },
    data: {
      status: input.status,
      ownerNotes: input.ownerNotes ?? booking.ownerNotes,
      ...(input.status === 'CANCELLED'
        ? {
            cancellationReason: input.cancellationReason ?? 'Cancelled by business owner',
            cancelledAt: new Date(),
          }
        : {}),
    },
    include: { business: true, service: true, customer: { select: { id: true, name: true } } },
  });

  if (input.status === 'CONFIRMED' || input.status === 'CANCELLED') {
    await dispatchNotification({
      userId: booking.customerId,
      type: input.status === 'CONFIRMED' ? 'BOOKING_CONFIRMED' : 'BOOKING_CANCELLED',
      title: `Booking ${input.status === 'CONFIRMED' ? 'Confirmed' : 'Cancelled'} (${booking.referenceCode})`,
      titleAm:
        input.status === 'CONFIRMED'
          ? `ቦታ ማስያዝ ተረጋግጧል (${booking.referenceCode})`
          : `ቦታ ማስያዝ ተሰርዟል (${booking.referenceCode})`,
      body: `Update from ${booking.business.name} for ${booking.service.name} on ${booking.bookingDate} at ${booking.startTime}.`,
      bodyAm: `ከ ${booking.business.nameAm || booking.business.name} ለ ${booking.bookingDate} መልዕክት።`,
      linkUrl: `/account/bookings`,
    });
  }

  return updated;
}

export async function sendUpcomingBookingReminders() {
  const now = new Date();
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const due = await prisma.booking.findMany({
    where: {
      status: 'CONFIRMED',
      reminderSentAt: null,
      startAt: { gte: now, lte: in24Hours },
    },
    include: {
      business: { select: { id: true, name: true, nameAm: true } },
      service: { select: { id: true, name: true, nameAm: true } },
    },
  });

  for (const b of due) {
    await dispatchNotification({
      userId: b.customerId,
      type: 'BOOKING_REMINDER',
      title: `Reminder: ${b.business.name} tomorrow`,
      titleAm: `ማስታወሻ: በ ${b.business.nameAm || b.business.name} ቀጠሮ አለዎት`,
      body: `Your reservation (${b.referenceCode}) for ${b.service.name} is scheduled for ${b.bookingDate} at ${b.startTime}.`,
      bodyAm: `የእርስዎ ቀጠሮ (${b.referenceCode}) በ ${b.bookingDate} ከሰዓት ${b.startTime} ነው።`,
      linkUrl: `/account/bookings`,
    });
    await prisma.booking.update({
      where: { id: b.id },
      data: { reminderSentAt: new Date() },
    });
  }

  return { remindersSent: due.length };
}
