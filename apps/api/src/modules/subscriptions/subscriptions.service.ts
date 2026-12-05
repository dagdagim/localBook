import type { BillingInterval, SubscriptionTier } from '@localbook/shared';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { requireStripeClient } from '../../config/stripe.js';
import { recordAuditLog } from '../../utils/audit.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors.js';
import { fulfillSubscriptionCheckoutSession } from '../payments/webhooks.routes.js';

export async function listPlans() {
  return prisma.subscriptionPlan.findMany({
    where: { isActive: true },
    orderBy: { monthlyPriceCents: 'asc' },
  });
}

export async function getOwnerSubscription(userId: string) {
  const [subscription, plans, listingCount] = await Promise.all([
    prisma.subscription.findUnique({
      where: { userId },
      include: {
        plan: true,
        invoices: { orderBy: { createdAt: 'desc' }, take: 24 },
      },
    }),
    listPlans(),
    prisma.business.count({ where: { ownerId: userId } }),
  ]);

  return {
    subscription,
    plans,
    usage: {
      listingsUsed: listingCount,
    },
  };
}

function resolveStripePriceId(
  plan: {
    tier: string;
    stripeMonthlyPriceId: string | null;
    stripeAnnualPriceId: string | null;
  },
  interval: BillingInterval,
): string | null {
  if (interval === 'MONTHLY') {
    if (plan.stripeMonthlyPriceId) return plan.stripeMonthlyPriceId;
    if (plan.tier === 'PROFESSIONAL') return env.STRIPE_PRO_MONTHLY_PRICE_ID || null;
    if (plan.tier === 'BUSINESS') return env.STRIPE_BUSINESS_MONTHLY_PRICE_ID || null;
  } else {
    if (plan.stripeAnnualPriceId) return plan.stripeAnnualPriceId;
    if (plan.tier === 'PROFESSIONAL') return env.STRIPE_PRO_ANNUAL_PRICE_ID || null;
    if (plan.tier === 'BUSINESS') return env.STRIPE_BUSINESS_ANNUAL_PRICE_ID || null;
  }
  return null;
}

export async function createSubscriptionCheckout(
  userId: string,
  tier: SubscriptionTier,
  billingInterval: BillingInterval,
) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundError('User not found');

  const plan = await prisma.subscriptionPlan.findUnique({ where: { tier } });
  if (!plan) throw new NotFoundError('Subscription plan not found');

  // Downgrading to FREE
  if (tier === 'FREE') {
    const existing = await prisma.subscription.findUnique({ where: { userId } });
    if (existing?.stripeSubscriptionId) {
      const stripe = requireStripeClient();
      await stripe.subscriptions.update(existing.stripeSubscriptionId, {
        cancel_at_period_end: true,
      });
      return prisma.subscription.update({
        where: { id: existing.id },
        data: { cancelAtPeriodEnd: true },
        include: { plan: true },
      });
    }

    const now = new Date();
    const nextMonth = new Date(now);
    nextMonth.setMonth(nextMonth.getMonth() + 1);

    const freeSub = await prisma.subscription.upsert({
      where: { userId },
      update: {
        planId: plan.id,
        billingInterval: 'MONTHLY',
        status: 'ACTIVE',
        cancelAtPeriodEnd: false,
        cancelledAt: null,
      },
      create: {
        userId,
        planId: plan.id,
        billingInterval: 'MONTHLY',
        status: 'ACTIVE',
        currentPeriodStart: now,
        currentPeriodEnd: nextMonth,
      },
      include: { plan: true },
    });

    return { subscription: freeSub, checkoutUrl: null };
  }

  const stripe = requireStripeClient();

  let stripeCustomerId = user.stripeCustomerId;
  if (!stripeCustomerId) {
    const customer = await stripe.customers.create({
      email: user.email,
      name: user.name,
      metadata: { userId: user.id },
    });
    stripeCustomerId = customer.id;
    await prisma.user.update({
      where: { id: user.id },
      data: { stripeCustomerId },
    });
  }

  const configuredPriceId = resolveStripePriceId(plan, billingInterval);
  const unitAmount =
    billingInterval === 'ANNUAL' ? plan.annualPriceCents : plan.monthlyPriceCents;

  // If owner already has an active Stripe subscription, upgrade/downgrade directly with proration
  const existingSub = await prisma.subscription.findUnique({ where: { userId } });
  if (existingSub?.stripeSubscriptionId && configuredPriceId) {
    const stripeSub = await stripe.subscriptions.retrieve(existingSub.stripeSubscriptionId);
    const firstItemId = stripeSub.items.data[0]?.id;
    if (firstItemId) {
      await stripe.subscriptions.update(existingSub.stripeSubscriptionId, {
        cancel_at_period_end: false,
        proration_behavior: 'create_prorations',
        items: [{ id: firstItemId, price: configuredPriceId }],
        metadata: { userId, planId: plan.id, tier, billingInterval },
      });

      const updated = await prisma.subscription.update({
        where: { id: existingSub.id },
        data: {
          planId: plan.id,
          billingInterval,
          cancelAtPeriodEnd: false,
        },
        include: { plan: true },
      });

      await recordAuditLog({
        actorId: userId,
        actorRole: user.role,
        action: 'SUBSCRIPTION_CHANGED',
        entityType: 'Subscription',
        entityId: updated.id,
        details: { tier, billingInterval },
      });

      return { subscription: updated, checkoutUrl: null };
    }
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: stripeCustomerId,
    success_url: `${env.APP_URL}/owner/subscription?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.APP_URL}/owner/subscription?checkout=cancelled`,
    line_items: [
      configuredPriceId
        ? { price: configuredPriceId, quantity: 1 }
        : {
            quantity: 1,
            price_data: {
              currency: 'usd',
              unit_amount: unitAmount,
              recurring: {
                interval: billingInterval === 'ANNUAL' ? 'year' : 'month',
              },
              product_data: {
                name: `LocalBook ${plan.name} (${billingInterval.toLowerCase()})`,
                description: plan.description,
              },
            },
          },
    ],
    subscription_data: {
      metadata: {
        userId,
        planId: plan.id,
        tier,
        billingInterval,
      },
    },
    metadata: {
      kind: 'SUBSCRIPTION_CHECKOUT',
      userId,
      planId: plan.id,
      tier,
      billingInterval,
    },
  });

  return { checkoutUrl: session.url, sessionId: session.id };
}

export async function verifySubscriptionCheckoutSession(sessionId: string, actorId: string) {
  const stripe = requireStripeClient();
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ['subscription', 'subscription.latest_invoice'],
  });

  if (session.metadata?.kind !== 'SUBSCRIPTION_CHECKOUT' || !session.metadata?.planId) {
    throw new BadRequestError('Invalid subscription checkout session');
  }
  if (session.metadata?.userId !== actorId) {
    throw new ForbiddenError('Not authorized to verify this subscription session');
  }
  if (
    session.status !== 'complete' ||
    (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required')
  ) {
    throw new BadRequestError('Subscription checkout has not completed yet', 'SUBSCRIPTION_NOT_COMPLETED');
  }

  await fulfillSubscriptionCheckoutSession(session);
  return getOwnerSubscription(actorId);
}

export async function cancelOwnerSubscription(userId: string) {
  const sub = await prisma.subscription.findUnique({
    where: { userId },
    include: { plan: true },
  });
  if (!sub) throw new NotFoundError('No active subscription found');
  if (sub.plan.tier === 'FREE') {
    throw new BadRequestError('Free plan does not require cancellation');
  }

  if (sub.stripeSubscriptionId) {
    const stripe = requireStripeClient();
    await stripe.subscriptions.update(sub.stripeSubscriptionId, {
      cancel_at_period_end: true,
    });
  }

  return prisma.subscription.update({
    where: { id: sub.id },
    data: { cancelAtPeriodEnd: true },
    include: { plan: true },
  });
}

export async function resumeOwnerSubscription(userId: string) {
  const sub = await prisma.subscription.findUnique({ where: { userId } });
  if (!sub) throw new NotFoundError('No subscription found');

  if (sub.stripeSubscriptionId) {
    const stripe = requireStripeClient();
    await stripe.subscriptions.update(sub.stripeSubscriptionId, {
      cancel_at_period_end: false,
    });
  }

  return prisma.subscription.update({
    where: { id: sub.id },
    data: { cancelAtPeriodEnd: false },
    include: { plan: true },
  });
}

export async function createBillingPortalSession(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.stripeCustomerId) {
    throw new BadRequestError('No Stripe billing profile linked to this account yet');
  }
  const stripe = requireStripeClient();
  const session = await stripe.billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    return_url: `${env.APP_URL}/owner/subscription`,
  });
  return { url: session.url };
}
