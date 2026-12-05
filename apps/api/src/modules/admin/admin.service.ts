import type { BusinessStatus, Prisma, ReviewStatus, UserRole } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { recordAuditLog } from '../../utils/audit.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import { dispatchNotification } from '../notifications/notifications.service.js';
import { recalculateBusinessRating } from '../reviews/reviews.routes.js';

export async function getAdminOverview() {
  const now = new Date();
  const sixMonthsAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));

  const [
    userCounts,
    businessCounts,
    bookingCounts,
    payments,
    activeSubscriptions,
    recentAuditLogs,
    categories,
  ] = await Promise.all([
    prisma.user.groupBy({ by: ['role'], _count: { id: true } }),
    prisma.business.groupBy({ by: ['status'], _count: { id: true } }),
    prisma.booking.groupBy({ by: ['status'], _count: { id: true } }),
    prisma.payment.findMany({
      where: { status: { in: ['PAID', 'PARTIALLY_REFUNDED'] } },
      select: { amountCents: true, refundedAmountCents: true, paidAt: true, createdAt: true },
    }),
    prisma.subscription.findMany({
      where: { status: { in: ['ACTIVE', 'TRIALING'] } },
      include: { plan: true },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { actor: { select: { id: true, name: true, email: true } } },
    }),
    prisma.category.findMany({
      where: { parentId: null },
      include: { _count: { select: { businesses: true } } },
      orderBy: { sortOrder: 'asc' },
    }),
  ]);

  const gmvCents = payments.reduce(
    (sum, p) => sum + Math.max(0, p.amountCents - p.refundedAmountCents),
    0,
  );

  const subscriptionMrrCents = activeSubscriptions.reduce((sum, s) => {
    if (s.plan.tier === 'FREE') return sum;
    return (
      sum +
      (s.billingInterval === 'ANNUAL'
        ? Math.round(s.plan.annualPriceCents / 12)
        : s.plan.monthlyPriceCents)
    );
  }, 0);

  const monthBuckets = new Map<string, { month: string; gmv: number; bookings: number }>();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
    monthBuckets.set(key, { month: label, gmv: 0, bookings: 0 });
  }

  for (const p of payments) {
    const dt = p.paidAt ?? p.createdAt;
    if (dt < sixMonthsAgo) continue;
    const bucket = monthBuckets.get(dt.toISOString().slice(0, 7));
    if (bucket) {
      bucket.gmv += Math.round((p.amountCents - p.refundedAmountCents) / 100);
    }
  }

  const recentBookings = await prisma.booking.findMany({
    where: { createdAt: { gte: sixMonthsAgo }, status: { not: 'CANCELLED' } },
    select: { bookingDate: true },
  });
  for (const b of recentBookings) {
    const bucket = monthBuckets.get(b.bookingDate.slice(0, 7));
    if (bucket) bucket.bookings += 1;
  }

  return {
    kpis: {
      gmvCents,
      subscriptionMrrCents,
      totalUsers: userCounts.reduce((s, r) => s + r._count.id, 0),
      totalBusinesses: businessCounts.reduce((s, r) => s + r._count.id, 0),
      pendingApprovals:
        businessCounts.find((b) => b.status === 'PENDING_REVIEW')?._count.id ?? 0,
      totalBookings: bookingCounts.reduce((s, r) => s + r._count.id, 0),
      activeSubscriptions: activeSubscriptions.length,
    },
    breakdowns: {
      usersByRole: userCounts,
      businessesByStatus: businessCounts,
      bookingsByStatus: bookingCounts,
      categories: categories.map((c) => ({
        name: c.name,
        businesses: c._count.businesses,
      })),
    },
    monthlySeries: Array.from(monthBuckets.values()),
    recentAuditLogs,
  };
}

export async function listAdminBusinesses(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query, 50);
  const where: Prisma.BusinessWhereInput = {};
  if (typeof query.status === 'string' && query.status) {
    where.status = query.status as BusinessStatus;
  }
  if (typeof query.q === 'string' && query.q.trim()) {
    const term = query.q.trim();
    where.OR = [
      { name: { contains: term, mode: 'insensitive' } },
      { city: { contains: term, mode: 'insensitive' } },
      { owner: { email: { contains: term, mode: 'insensitive' } } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.business.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        category: true,
        owner: { select: { id: true, name: true, email: true } },
        _count: { select: { services: true, bookings: true, reviews: true } },
      },
    }),
    prisma.business.count({ where }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function moderateBusiness(
  businessId: string,
  adminId: string,
  input: { status: BusinessStatus; rejectionReason?: string; isFeatured?: boolean },
  ipAddress?: string,
) {
  const existing = await prisma.business.findUnique({ where: { id: businessId } });
  if (!existing) throw new NotFoundError('Business not found');

  const updated = await prisma.business.update({
    where: { id: businessId },
    data: {
      status: input.status,
      rejectionReason: input.status === 'REJECTED' || input.status === 'SUSPENDED'
        ? input.rejectionReason ?? 'Does not meet platform standards'
        : null,
      ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
    },
    include: { category: true, owner: { select: { id: true, name: true, email: true } } },
  });

  await dispatchNotification({
    userId: existing.ownerId,
    type: 'BUSINESS_STATUS_UPDATED',
    title: `Listing Status Updated: ${input.status}`,
    titleAm: `የንግድ ዝርዝር ሁኔታ ተዘምኗል: ${input.status}`,
    body: `${existing.name} is now ${input.status.replace('_', ' ').toLowerCase()}.${input.rejectionReason ? ` Note: ${input.rejectionReason}` : ''}`,
    bodyAm: `${existing.nameAm || existing.name} ሁኔታ ወደ ${input.status} ተቀይሯል።`,
    linkUrl: `/owner/listings`,
  });

  await recordAuditLog({
    actorId: adminId,
    actorRole: 'ADMIN',
    action: `BUSINESS_${input.status}`,
    entityType: 'Business',
    entityId: businessId,
    details: { status: input.status, rejectionReason: input.rejectionReason, isFeatured: input.isFeatured },
    ipAddress,
  });

  return updated;
}

export async function listAdminUsers(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query, 50);
  const where: Prisma.UserWhereInput = {};
  if (typeof query.role === 'string' && query.role) {
    where.role = query.role as UserRole;
  }
  if (typeof query.q === 'string' && query.q.trim()) {
    const q = query.q.trim();
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        adminPermissions: true,
        isSuspended: true,
        emailVerifiedAt: true,
        preferredLanguage: true,
        createdAt: true,
        _count: { select: { businesses: true, bookings: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function updateAdminUser(
  targetUserId: string,
  adminId: string,
  data: { role?: UserRole; isSuspended?: boolean; adminPermissions?: string[] },
  ipAddress?: string,
) {
  if (targetUserId === adminId && data.isSuspended) {
    throw new BadRequestError('Administrators cannot suspend their own account');
  }

  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      adminPermissions: true,
      isSuspended: true,
    },
  });

  if (data.isSuspended) {
    await prisma.refreshToken.updateMany({
      where: { userId: targetUserId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  await recordAuditLog({
    actorId: adminId,
    actorRole: 'ADMIN',
    action: 'USER_UPDATED_BY_ADMIN',
    entityType: 'User',
    entityId: targetUserId,
    details: data,
    ipAddress,
  });

  return updated;
}

export async function listAllAdminBookings(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query, 50);
  const where: Prisma.BookingWhereInput = {};
  if (typeof query.status === 'string' && query.status) {
    where.status = query.status as Prisma.BookingWhereInput['status'];
  }

  const [items, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        customer: { select: { id: true, name: true, email: true } },
        business: { select: { id: true, name: true, city: true } },
        service: { select: { id: true, name: true } },
        payment: true,
      },
    }),
    prisma.booking.count({ where }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function listAdminTransactions(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query, 50);
  const [items, total] = await Promise.all([
    prisma.payment.findMany({
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        user: { select: { id: true, name: true, email: true } },
        business: { select: { id: true, name: true } },
        booking: { select: { id: true, referenceCode: true, bookingDate: true } },
      },
    }),
    prisma.payment.count(),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function listAdminSubscriptions(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query, 50);
  const [items, total] = await Promise.all([
    prisma.subscription.findMany({
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        user: { select: { id: true, name: true, email: true } },
        plan: true,
      },
    }),
    prisma.subscription.count(),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function listAdminReviews(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query, 50);
  const where: Prisma.ReviewWhereInput = {};
  if (typeof query.status === 'string' && query.status) {
    where.status = query.status as ReviewStatus;
  }

  const [items, total] = await Promise.all([
    prisma.review.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        customer: { select: { id: true, name: true, email: true } },
        business: { select: { id: true, name: true, slug: true } },
      },
    }),
    prisma.review.count({ where }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function moderateReview(
  reviewId: string,
  adminId: string,
  data: { status: ReviewStatus; moderationNote?: string },
  ipAddress?: string,
) {
  const review = await prisma.review.update({
    where: { id: reviewId },
    data: {
      status: data.status,
      moderationNote: data.moderationNote ?? null,
    },
  });

  await recalculateBusinessRating(review.businessId);

  await recordAuditLog({
    actorId: adminId,
    actorRole: 'ADMIN',
    action: `REVIEW_${data.status}`,
    entityType: 'Review',
    entityId: reviewId,
    details: data,
    ipAddress,
  });

  return review;
}

export async function listAuditLogs(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query, 50);
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        actor: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.auditLog.count(),
  ]);
  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function getAdminReportsSummary() {
  const [businessesByCity, topBusinesses, settledPayments, bookingsByStatus, inquiries] =
    await Promise.all([
      prisma.business.groupBy({
        by: ['city'],
        where: { status: 'APPROVED' },
        _count: { id: true },
        _avg: { averageRating: true },
      }),
      prisma.business.findMany({
        where: { status: 'APPROVED' },
        orderBy: [{ bookingCount: 'desc' }, { averageRating: 'desc' }],
        take: 10,
        select: {
          id: true,
          name: true,
          slug: true,
          city: true,
          bookingCount: true,
          averageRating: true,
          reviewCount: true,
          viewCount: true,
          category: { select: { name: true } },
        },
      }),
      prisma.payment.findMany({
        where: { status: { in: ['PAID', 'PARTIALLY_REFUNDED'] } },
        select: {
          amountCents: true,
          refundedAmountCents: true,
          business: { select: { id: true, name: true, category: { select: { name: true } } } },
        },
      }),
      prisma.booking.groupBy({ by: ['status'], _count: { id: true } }),
      prisma.contactInquiry.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
    ]);

  const revenueByCategory = new Map<string, number>();
  const revenueByBusiness = new Map<string, number>();

  for (const p of settledPayments) {
    const net = Math.max(0, p.amountCents - p.refundedAmountCents);
    const catName = p.business.category.name;
    revenueByCategory.set(catName, (revenueByCategory.get(catName) ?? 0) + net);
    revenueByBusiness.set(p.business.id, (revenueByBusiness.get(p.business.id) ?? 0) + net);
  }

  return {
    cities: businessesByCity.map((c) => ({
      city: c.city,
      venues: c._count.id,
      avgRating: c._avg.averageRating ? Math.round(c._avg.averageRating * 10) / 10 : 0,
    })),
    categoryRevenue: Array.from(revenueByCategory.entries()).map(([category, netCents]) => ({
      category,
      netRevenueDollars: Math.round(netCents / 100),
    })),
    topBusinesses: topBusinesses.map((b) => ({
      ...b,
      netRevenueCents: revenueByBusiness.get(b.id) ?? 0,
    })),
    bookingsByStatus: bookingsByStatus.map((s) => ({
      status: s.status,
      count: s._count.id,
    })),
    inquiries,
  };
}
