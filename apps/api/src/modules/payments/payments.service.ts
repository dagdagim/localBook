import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { requireStripeClient } from '../../config/stripe.js';
import { recordAuditLog } from '../../utils/audit.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import { dispatchNotification } from '../notifications/notifications.service.js';
import { fulfillBookingCheckoutSession } from './webhooks.routes.js';

export async function createBookingCheckoutSession(bookingId: string, customerId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      business: true,
      service: true,
      customer: true,
      payment: true,
    },
  });

  if (!booking) throw new NotFoundError('Booking not found');
  if (booking.customerId !== customerId) {
    throw new ForbiddenError('You can only pay for your own booking');
  }
  if (booking.status === 'CANCELLED') {
    throw new BadRequestError('Cannot pay for a cancelled booking');
  }
  if (booking.paymentStatus === 'PAID') {
    throw new BadRequestError('This booking has already been paid');
  }
  if (booking.totalAmountCents <= 0) {
    throw new BadRequestError('Free services do not require online payment');
  }

  const stripe = requireStripeClient();

  let stripeCustomerId = booking.customer.stripeCustomerId;
  if (!stripeCustomerId) {
    const customer = await stripe.customers.create({
      email: booking.customer.email,
      name: booking.customer.name,
      metadata: { userId: booking.customer.id },
    });
    stripeCustomerId = customer.id;
    await prisma.user.update({
      where: { id: booking.customer.id },
      data: { stripeCustomerId },
    });
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer: stripeCustomerId,
    success_url: `${env.APP_URL}/account/bookings?checkout=success&bookingId=${booking.id}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.APP_URL}/account/bookings?checkout=cancelled&bookingId=${booking.id}`,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: booking.currency.toLowerCase(),
          unit_amount: booking.totalAmountCents,
          product_data: {
            name: `${booking.business.name} — ${booking.service.name}`,
            description: `Reservation ${booking.referenceCode} on ${booking.bookingDate} at ${booking.startTime} (${booking.guestCount} guest(s))`,
          },
        },
      },
    ],
    metadata: {
      kind: 'BOOKING_PAYMENT',
      bookingId: booking.id,
      userId: booking.customerId,
      businessId: booking.businessId,
    },
  });

  const payment = await prisma.payment.upsert({
    where: { bookingId: booking.id },
    update: {
      stripeCheckoutSessionId: session.id,
      status: 'PENDING',
      amountCents: booking.totalAmountCents,
      currency: booking.currency,
    },
    create: {
      bookingId: booking.id,
      userId: booking.customerId,
      businessId: booking.businessId,
      amountCents: booking.totalAmountCents,
      currency: booking.currency,
      status: 'PENDING',
      stripeCheckoutSessionId: session.id,
    },
  });

  return {
    checkoutUrl: session.url,
    sessionId: session.id,
    paymentId: payment.id,
  };
}

export async function verifyBookingCheckoutSession(
  sessionId: string,
  actorId: string,
  actorRole: string,
) {
  const stripe = requireStripeClient();
  const session = await stripe.checkout.sessions.retrieve(sessionId);

  if (session.metadata?.kind !== 'BOOKING_PAYMENT' || !session.metadata?.bookingId) {
    throw new BadRequestError('Invalid booking checkout session');
  }
  if (actorRole !== 'ADMIN' && session.metadata?.userId !== actorId) {
    throw new ForbiddenError('Not authorized to verify this payment session');
  }
  if (session.payment_status !== 'paid') {
    throw new BadRequestError('Payment has not completed yet on Stripe Checkout', 'PAYMENT_NOT_COMPLETED');
  }

  await fulfillBookingCheckoutSession(session);

  return prisma.booking.findUnique({
    where: { id: session.metadata.bookingId },
    include: {
      payment: true,
      business: { select: { id: true, name: true, slug: true } },
      service: { select: { id: true, name: true } },
    },
  });
}

export async function listCustomerPayments(customerId: string, page = 1, limit = 20) {
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.payment.findMany({
      where: { userId: customerId },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        booking: { select: { id: true, referenceCode: true, bookingDate: true, startTime: true, status: true } },
        business: { select: { id: true, name: true, slug: true } },
      },
    }),
    prisma.payment.count({ where: { userId: customerId } }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function listOwnerPayments(ownerId: string, query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query, 50);
  const where: Prisma.PaymentWhereInput = {
    business: { ownerId },
  };

  const [items, total, totalsAgg] = await Promise.all([
    prisma.payment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        booking: {
          select: {
            id: true,
            referenceCode: true,
            bookingDate: true,
            startTime: true,
            status: true,
            service: { select: { name: true } },
          },
        },
        user: { select: { id: true, name: true, email: true } },
        business: { select: { id: true, name: true } },
      },
    }),
    prisma.payment.count({ where }),
    prisma.payment.aggregate({
      where: { business: { ownerId }, status: { in: ['PAID', 'PARTIALLY_REFUNDED'] } },
      _sum: { amountCents: true, refundedAmountCents: true },
    }),
  ]);

  const grossCents = totalsAgg._sum.amountCents ?? 0;
  const refundedCents = totalsAgg._sum.refundedAmountCents ?? 0;

  return {
    items,
    summary: {
      grossCents,
      refundedCents,
      netCents: Math.max(0, grossCents - refundedCents),
    },
    meta: buildPaginationMeta(page, limit, total),
  };
}

export async function refundPayment(
  paymentId: string,
  actorId: string,
  actorRole: string,
  amountCents?: number,
  reason?: string,
) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { business: true, booking: true },
  });

  if (!payment) throw new NotFoundError('Payment record not found');
  if (actorRole !== 'ADMIN' && payment.business.ownerId !== actorId) {
    throw new ForbiddenError('Not authorized to refund this transaction');
  }
  if (!payment.stripePaymentIntentId) {
    throw new BadRequestError('No settled Stripe PaymentIntent associated with this record');
  }
  if (payment.status !== 'PAID' && payment.status !== 'PARTIALLY_REFUNDED') {
    throw new BadRequestError('Only settled payments can be refunded');
  }

  const remainingCents = payment.amountCents - payment.refundedAmountCents;
  const refundAmount = amountCents ? Math.min(amountCents, remainingCents) : remainingCents;
  if (refundAmount <= 0) {
    throw new BadRequestError('Payment has already been fully refunded');
  }

  const stripe = requireStripeClient();
  const refund = await stripe.refunds.create({
    payment_intent: payment.stripePaymentIntentId,
    amount: refundAmount,
    reason: 'requested_by_customer',
    metadata: {
      paymentId: payment.id,
      bookingId: payment.bookingId,
      actorId,
      note: reason ?? '',
    },
  });

  const newRefundedTotal = payment.refundedAmountCents + refundAmount;
  const isFullRefund = newRefundedTotal >= payment.amountCents;

  const updated = await prisma.$transaction(async (tx) => {
    const p = await tx.payment.update({
      where: { id: payment.id },
      data: {
        refundedAmountCents: newRefundedTotal,
        stripeRefundId: refund.id,
        status: isFullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
        refundedAt: new Date(),
      },
    });
    await tx.booking.update({
      where: { id: payment.bookingId },
      data: {
        paymentStatus: isFullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
      },
    });
    return p;
  });

  await dispatchNotification({
    userId: payment.userId,
    type: 'SYSTEM',
    title: `Refund Processed (${payment.booking.referenceCode})`,
    titleAm: `ተመላሽ ገንዘብ ተከናውኗል (${payment.booking.referenceCode})`,
    body: `A refund of ${(refundAmount / 100).toFixed(2)} ${payment.currency} has been issued to your original payment method.`,
    bodyAm: `የ ${(refundAmount / 100).toFixed(2)} ${payment.currency} ተመላሽ ገንዘብ ወደ ካርድዎ ተልኳል።`,
    linkUrl: `/account/bookings`,
  });

  await recordAuditLog({
    actorId,
    actorRole,
    action: 'PAYMENT_REFUNDED',
    entityType: 'Payment',
    entityId: payment.id,
    details: { refundAmount, stripeRefundId: refund.id, reason },
  });

  return updated;
}
