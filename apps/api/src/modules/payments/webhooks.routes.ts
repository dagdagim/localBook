import express, { Router } from 'express';
import type Stripe from 'stripe';
import type { BillingInterval, SubscriptionStatus } from '@localbook/shared';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { getStripeClientOptional, requireStripeClient } from '../../config/stripe.js';
import { BadRequestError, ServiceUnavailableError } from '../../utils/errors.js';
import { dispatchNotification } from '../notifications/notifications.service.js';

export const webhooksRouter = Router();

function mapStripeSubscriptionStatus(status: Stripe.Subscription.Status): SubscriptionStatus {
  switch (status) {
    case 'active':
      return 'ACTIVE';
    case 'trialing':
      return 'TRIALING';
    case 'past_due':
    case 'unpaid':
      return 'PAST_DUE';
    case 'canceled':
      return 'CANCELLED';
    default:
      return 'INCOMPLETE';
  }
}

function extractInvoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const legacySub = (invoice as unknown as { subscription?: string | { id: string } | null }).subscription;
  if (typeof legacySub === 'string') return legacySub;
  if (legacySub?.id) return legacySub.id;

  const parentSub = (
    invoice as unknown as {
      parent?: { subscription_details?: { subscription?: string | { id: string } | null } };
    }
  ).parent?.subscription_details?.subscription;
  if (typeof parentSub === 'string') return parentSub;
  return parentSub?.id ?? null;
}

function extractSubscriptionPeriod(stripeSub: Stripe.Subscription): {
  periodStart: Date | null;
  periodEnd: Date | null;
} {
  const legacy = stripeSub as unknown as {
    current_period_start?: number;
    current_period_end?: number;
    items?: { data?: Array<{ current_period_start?: number; current_period_end?: number }> };
  };
  const startSec = legacy.current_period_start ?? legacy.items?.data?.[0]?.current_period_start;
  const endSec = legacy.current_period_end ?? legacy.items?.data?.[0]?.current_period_end;
  return {
    periodStart: startSec ? new Date(startSec * 1000) : null,
    periodEnd: endSec ? new Date(endSec * 1000) : null,
  };
}

export async function fulfillBookingCheckoutSession(session: Stripe.Checkout.Session) {
  const bookingId = session.metadata?.bookingId;
  if (!bookingId) return { skipped: true, bookingId: null };

  const existingPayment = await prisma.payment.findUnique({ where: { bookingId } });
  const wasAlreadyPaid = existingPayment?.status === 'PAID';

  const stripe = requireStripeClient();
  let receiptUrl: string | null = existingPayment?.receiptUrl ?? null;
  let cardLast4: string | null = existingPayment?.paymentMethodLast4 ?? null;
  let cardBrand: string | null = existingPayment?.paymentMethodBrand ?? null;
  const paymentIntentId =
    typeof session.payment_intent === 'string'
      ? session.payment_intent
      : session.payment_intent?.id ?? existingPayment?.stripePaymentIntentId ?? null;

  if (paymentIntentId && (!receiptUrl || !cardLast4)) {
    try {
      const pi = await stripe.paymentIntents.retrieve(paymentIntentId, {
        expand: ['latest_charge'],
      });
      const charge = pi.latest_charge as Stripe.Charge | null;
      receiptUrl = charge?.receipt_url ?? receiptUrl;
      cardLast4 = charge?.payment_method_details?.card?.last4 ?? cardLast4;
      cardBrand = charge?.payment_method_details?.card?.brand ?? cardBrand;
    } catch (err) {
      logger.warn({ err, paymentIntentId }, 'Could not retrieve charge receipt details');
    }
  }

  const booking = await prisma.$transaction(async (tx) => {
    await tx.payment.updateMany({
      where: { bookingId },
      data: {
        status: 'PAID',
        stripeCheckoutSessionId: session.id,
        stripePaymentIntentId: paymentIntentId,
        receiptUrl,
        paymentMethodLast4: cardLast4,
        paymentMethodBrand: cardBrand,
        paidAt: existingPayment?.paidAt ?? new Date(),
      },
    });

    return tx.booking.update({
      where: { id: bookingId },
      data: {
        paymentStatus: 'PAID',
        status: 'CONFIRMED',
      },
      include: { business: true, service: true },
    });
  });

  if (!wasAlreadyPaid) {
    await Promise.all([
      dispatchNotification({
        userId: booking.customerId,
        type: 'PAYMENT_CONFIRMED',
        title: `Payment & Booking Confirmed (${booking.referenceCode})`,
        titleAm: `ክፍያ እና ቦታ ማስያዝ ተረጋግጧል (${booking.referenceCode})`,
        body: `Paid ${(booking.totalAmountCents / 100).toFixed(2)} ${booking.currency} for ${booking.service.name} at ${booking.business.name}.`,
        bodyAm: `በ ${booking.business.nameAm || booking.business.name} የ ${(booking.totalAmountCents / 100).toFixed(2)} ${booking.currency} ክፍያ ተረጋግጧል።`,
        linkUrl: `/account/bookings`,
      }),
      dispatchNotification({
        userId: booking.business.ownerId,
        type: 'PAYMENT_CONFIRMED',
        title: `Payment Received (${booking.referenceCode})`,
        titleAm: `ክፍያ ደርሷል (${booking.referenceCode})`,
        body: `Customer payment settled for ${booking.service.name} on ${booking.bookingDate}.`,
        bodyAm: `ለ ${booking.bookingDate} የደንበኛ ክፍያ ተፈጽሟል።`,
        linkUrl: `/owner/transactions`,
      }),
    ]);
  }

  return { skipped: wasAlreadyPaid, bookingId };
}

export async function fulfillSubscriptionCheckoutSession(session: Stripe.Checkout.Session) {
  const userId = session.metadata?.userId;
  const planId = session.metadata?.planId;
  if (!userId || !planId) return { skipped: true };

  const expandedSub =
    typeof session.subscription === 'object' && session.subscription !== null
      ? (session.subscription as Stripe.Subscription)
      : null;
  const stripeSubId =
    typeof session.subscription === 'string'
      ? session.subscription
      : expandedSub?.id ?? null;

  const now = new Date();
  const interval = (session.metadata?.billingInterval as BillingInterval) || 'MONTHLY';
  const extractedPeriod = expandedSub ? extractSubscriptionPeriod(expandedSub) : null;
  const periodStart = extractedPeriod?.periodStart ?? now;
  const periodEnd =
    extractedPeriod?.periodEnd ??
    (() => {
      const fallback = new Date(now);
      if (interval === 'ANNUAL') fallback.setFullYear(fallback.getFullYear() + 1);
      else fallback.setMonth(fallback.getMonth() + 1);
      return fallback;
    })();

  const sub = await prisma.subscription.upsert({
    where: { userId },
    update: {
      planId,
      billingInterval: interval,
      status: expandedSub ? mapStripeSubscriptionStatus(expandedSub.status) : 'ACTIVE',
      stripeCustomerId:
        typeof session.customer === 'string' ? session.customer : session.customer?.id ?? null,
      stripeSubscriptionId: stripeSubId,
      currentPeriodStart: periodStart,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: expandedSub?.cancel_at_period_end ?? false,
      cancelledAt: null,
    },
    create: {
      userId,
      planId,
      billingInterval: interval,
      status: expandedSub ? mapStripeSubscriptionStatus(expandedSub.status) : 'ACTIVE',
      stripeCustomerId:
        typeof session.customer === 'string' ? session.customer : session.customer?.id ?? null,
      stripeSubscriptionId: stripeSubId,
      currentPeriodStart: periodStart,
      currentPeriodEnd: periodEnd,
    },
  });

  const latestInvoice =
    expandedSub && typeof expandedSub.latest_invoice === 'object' && expandedSub.latest_invoice !== null
      ? (expandedSub.latest_invoice as Stripe.Invoice)
      : null;

  if (latestInvoice?.id && latestInvoice.status === 'paid') {
    await prisma.subscriptionInvoice.upsert({
      where: { stripeInvoiceId: latestInvoice.id },
      update: {
        status: 'PAID',
        amountCents: latestInvoice.amount_paid,
        invoicePdfUrl: latestInvoice.invoice_pdf ?? null,
        hostedInvoiceUrl: latestInvoice.hosted_invoice_url ?? null,
        paidAt: new Date(),
      },
      create: {
        subscriptionId: sub.id,
        stripeInvoiceId: latestInvoice.id,
        amountCents: latestInvoice.amount_paid,
        currency: latestInvoice.currency.toUpperCase(),
        status: 'PAID',
        invoicePdfUrl: latestInvoice.invoice_pdf ?? null,
        hostedInvoiceUrl: latestInvoice.hosted_invoice_url ?? null,
        periodStart,
        periodEnd,
        paidAt: new Date(),
      },
    });
  }

  return { skipped: false, subscriptionId: sub.id };
}

export async function processStripeWebhookEvent(event: Stripe.Event) {
  // Idempotency check
  const alreadyProcessed = await prisma.processedWebhookEvent.findUnique({
    where: { id: event.id },
  });
  if (alreadyProcessed) {
    return { skipped: true };
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const kind = session.metadata?.kind;

      if (kind === 'BOOKING_PAYMENT' && session.metadata?.bookingId) {
        await fulfillBookingCheckoutSession(session);
      } else if (kind === 'SUBSCRIPTION_CHECKOUT' && session.metadata?.userId && session.metadata?.planId) {
        await fulfillSubscriptionCheckoutSession(session);
      }
      break;
    }

    case 'checkout.session.expired': {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.metadata?.kind === 'BOOKING_PAYMENT' && session.metadata?.bookingId) {
        await prisma.payment.updateMany({
          where: { bookingId: session.metadata.bookingId, status: 'PENDING' },
          data: {
            status: 'FAILED',
            failureReason: 'Stripe Checkout session expired before completion',
          },
        });
      }
      break;
    }

    case 'payment_intent.succeeded': {
      const pi = event.data.object as Stripe.PaymentIntent;
      const payment = await prisma.payment.findFirst({
        where: { stripePaymentIntentId: pi.id },
      });
      if (payment) {
        let receiptUrl = payment.receiptUrl;
        let cardLast4 = payment.paymentMethodLast4;
        let cardBrand = payment.paymentMethodBrand;

        const stripe = getStripeClientOptional();
        if (stripe && (!receiptUrl || !cardLast4)) {
          try {
            const fullPi = await stripe.paymentIntents.retrieve(pi.id, {
              expand: ['latest_charge'],
            });
            const charge = fullPi.latest_charge as Stripe.Charge | null;
            receiptUrl = charge?.receipt_url ?? receiptUrl;
            cardLast4 = charge?.payment_method_details?.card?.last4 ?? cardLast4;
            cardBrand = charge?.payment_method_details?.card?.brand ?? cardBrand;
          } catch (err) {
            logger.warn({ err, paymentIntentId: pi.id }, 'Could not retrieve charge receipt details');
          }
        }

        await prisma.$transaction(async (tx) => {
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              status: payment.status === 'PENDING' ? 'PAID' : payment.status,
              receiptUrl,
              paymentMethodLast4: cardLast4,
              paymentMethodBrand: cardBrand,
              paidAt: payment.paidAt ?? new Date(),
            },
          });
          if (payment.status === 'PENDING') {
            await tx.booking.update({
              where: { id: payment.bookingId },
              data: { paymentStatus: 'PAID', status: 'CONFIRMED' },
            });
          }
        });
      }
      break;
    }

    case 'payment_intent.payment_failed': {
      const pi = event.data.object as Stripe.PaymentIntent;
      const failureMsg = pi.last_payment_error?.message ?? 'Payment failed';
      const failedPayments = await prisma.payment.findMany({
        where: { stripePaymentIntentId: pi.id },
        include: { booking: true },
      });
      await prisma.payment.updateMany({
        where: { stripePaymentIntentId: pi.id },
        data: {
          status: 'FAILED',
          failureReason: failureMsg,
        },
      });
      for (const p of failedPayments) {
        await prisma.booking.update({
          where: { id: p.bookingId },
          data: { paymentStatus: 'FAILED' },
        });
        await dispatchNotification({
          userId: p.userId,
          type: 'SYSTEM',
          title: `Payment Attempt Failed (${p.booking.referenceCode})`,
          titleAm: `የክፍያ ሙከራ አልተሳካም (${p.booking.referenceCode})`,
          body: `${failureMsg}. Please retry payment from your bookings page.`,
          bodyAm: `${failureMsg}። እባክዎ ከቦታ ማስያዣዎችዎ ገጽ እንደገና ይሞክሩ።`,
          linkUrl: `/account/bookings`,
        });
      }
      break;
    }

    case 'charge.refunded': {
      const charge = event.data.object as Stripe.Charge;
      const piId =
        typeof charge.payment_intent === 'string'
          ? charge.payment_intent
          : charge.payment_intent?.id ?? null;
      if (!piId) break;

      const payment = await prisma.payment.findFirst({
        where: { stripePaymentIntentId: piId },
        include: { booking: true },
      });
      if (!payment) break;

      const totalRefunded = Math.min(charge.amount_refunded ?? payment.amountCents, payment.amountCents);
      if (totalRefunded <= payment.refundedAmountCents) break;

      const isFull = totalRefunded >= payment.amountCents;
      const nextStatus = isFull ? 'REFUNDED' : 'PARTIALLY_REFUNDED';

      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            refundedAmountCents: totalRefunded,
            stripeRefundId: charge.refunds?.data?.[0]?.id ?? payment.stripeRefundId,
            status: nextStatus,
            refundedAt: new Date(),
          },
        });
        await tx.booking.update({
          where: { id: payment.bookingId },
          data: { paymentStatus: nextStatus },
        });
      });

      await dispatchNotification({
        userId: payment.userId,
        type: 'SYSTEM',
        title: `Refund Synced (${payment.booking.referenceCode})`,
        titleAm: `ተመላሽ ገንዘብ ተዘምኗል (${payment.booking.referenceCode})`,
        body: `Refund total updated to ${(totalRefunded / 100).toFixed(2)} ${payment.currency}.`,
        bodyAm: `ጠቅላላ ተመላሽ ገንዘብ ወደ ${(totalRefunded / 100).toFixed(2)} ${payment.currency} ተዘምኗል።`,
        linkUrl: `/account/bookings`,
      });
      break;
    }

    case 'invoice.paid': {
      const invoice = event.data.object as Stripe.Invoice;
      const stripeSubId = extractInvoiceSubscriptionId(invoice);

      if (stripeSubId) {
        const sub = await prisma.subscription.findUnique({
          where: { stripeSubscriptionId: stripeSubId },
          include: { plan: true },
        });
        if (sub) {
          const periodStart = new Date((invoice.period_start || Date.now() / 1000) * 1000);
          const periodEnd = new Date((invoice.period_end || Date.now() / 1000) * 1000);

          await prisma.subscription.update({
            where: { id: sub.id },
            data: { status: 'ACTIVE' },
          });

          await prisma.subscriptionInvoice.upsert({
            where: { stripeInvoiceId: invoice.id },
            update: {
              status: 'PAID',
              amountCents: invoice.amount_paid,
              invoicePdfUrl: invoice.invoice_pdf ?? null,
              hostedInvoiceUrl: invoice.hosted_invoice_url ?? null,
              paidAt: new Date(),
            },
            create: {
              subscriptionId: sub.id,
              stripeInvoiceId: invoice.id,
              amountCents: invoice.amount_paid,
              currency: invoice.currency.toUpperCase(),
              status: 'PAID',
              invoicePdfUrl: invoice.invoice_pdf ?? null,
              hostedInvoiceUrl: invoice.hosted_invoice_url ?? null,
              periodStart,
              periodEnd,
              paidAt: new Date(),
            },
          });

          await dispatchNotification({
            userId: sub.userId,
            type: 'SUBSCRIPTION_RENEWAL',
            title: `Subscription Invoice Paid (${sub.plan.name})`,
            titleAm: `የደንበኝነት ምዝገባ ክፍያ ተፈጽሟል (${sub.plan.nameAm})`,
            body: `Your invoice of ${(invoice.amount_paid / 100).toFixed(2)} ${invoice.currency.toUpperCase()} has been settled.`,
            bodyAm: `የ ${(invoice.amount_paid / 100).toFixed(2)} ${invoice.currency.toUpperCase()} የደንበኝነት ምዝገባ ክፍያዎ ተከፍሏል።`,
            linkUrl: `/owner/subscription`,
          });
        }
      }
      break;
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice;
      const stripeSubId = extractInvoiceSubscriptionId(invoice);

      if (stripeSubId) {
        const sub = await prisma.subscription.findUnique({
          where: { stripeSubscriptionId: stripeSubId },
          include: { plan: true },
        });
        if (sub) {
          const periodStart = new Date((invoice.period_start || Date.now() / 1000) * 1000);
          const periodEnd = new Date((invoice.period_end || Date.now() / 1000) * 1000);

          await prisma.subscription.update({
            where: { id: sub.id },
            data: { status: 'PAST_DUE' },
          });

          await prisma.subscriptionInvoice.upsert({
            where: { stripeInvoiceId: invoice.id },
            update: { status: 'FAILED' },
            create: {
              subscriptionId: sub.id,
              stripeInvoiceId: invoice.id,
              amountCents: invoice.amount_due,
              currency: invoice.currency.toUpperCase(),
              status: 'FAILED',
              invoicePdfUrl: invoice.invoice_pdf ?? null,
              hostedInvoiceUrl: invoice.hosted_invoice_url ?? null,
              periodStart,
              periodEnd,
            },
          });

          await dispatchNotification({
            userId: sub.userId,
            type: 'SUBSCRIPTION_RENEWAL',
            title: `Subscription Payment Failed (${sub.plan.name})`,
            titleAm: `የደንበኝነት ምዝገባ ክፍያ አልተሳካም (${sub.plan.nameAm})`,
            body: 'We could not charge your renewal payment method. Update your billing details in the Owner portal.',
            bodyAm: 'የእድሳት ክፍያዎን ማስከፈል አልተቻለም። እባክዎ የክፍያ ዝርዝርዎን ያዘምኑ።',
            linkUrl: `/owner/subscription`,
          });
        }
      }
      break;
    }

    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const stripeSub = event.data.object as Stripe.Subscription;
      const sub = await prisma.subscription.findUnique({
        where: { stripeSubscriptionId: stripeSub.id },
        include: { plan: true },
      });
      if (sub) {
        const nextStatus =
          event.type === 'customer.subscription.deleted'
            ? 'CANCELLED'
            : mapStripeSubscriptionStatus(stripeSub.status);
        const { periodStart, periodEnd } = extractSubscriptionPeriod(stripeSub);
        await prisma.subscription.update({
          where: { id: sub.id },
          data: {
            status: nextStatus,
            cancelAtPeriodEnd: stripeSub.cancel_at_period_end,
            ...(periodStart ? { currentPeriodStart: periodStart } : {}),
            ...(periodEnd ? { currentPeriodEnd: periodEnd } : {}),
            cancelledAt: stripeSub.canceled_at
              ? new Date(stripeSub.canceled_at * 1000)
              : event.type === 'customer.subscription.deleted'
                ? new Date()
                : null,
          },
        });
        if (event.type === 'customer.subscription.deleted') {
          await dispatchNotification({
            userId: sub.userId,
            type: 'SUBSCRIPTION_RENEWAL',
            title: `Subscription Ended (${sub.plan.name})`,
            titleAm: `የደንበኝነት ምዝገባ ተጠናቋል (${sub.plan.nameAm})`,
            body: 'Your paid subscription has ended cleanly. You can renew anytime from your Owner portal.',
            bodyAm: 'የክፍያ ደንበኝነት ምዝገባዎ ተጠናቋል። በማንኛውም ጊዜ ማደስ ይችላሉ።',
            linkUrl: `/owner/subscription`,
          });
        }
      }
      break;
    }

    default:
      break;
  }

  await prisma.processedWebhookEvent.create({
    data: { id: event.id, type: event.type },
  });

  return { skipped: false };
}

webhooksRouter.post(
  '/stripe',
  express.raw({ type: 'application/json' }),
  async (req, res, next) => {
    try {
      if (!env.STRIPE_WEBHOOK_SECRET) {
        throw new ServiceUnavailableError(
          'STRIPE_WEBHOOK_SECRET is not configured',
          'STRIPE_WEBHOOK_NOT_CONFIGURED',
        );
      }

      const sig = req.headers['stripe-signature'];
      if (!sig || typeof sig !== 'string') {
        throw new BadRequestError('Missing Stripe-Signature header');
      }

      const stripe = requireStripeClient();
      const event = stripe.webhooks.constructEvent(req.body as Buffer, sig, env.STRIPE_WEBHOOK_SECRET);

      const result = await processStripeWebhookEvent(event);
      res.json({ received: true, ...result });
    } catch (err) {
      next(err);
    }
  },
);
