import { Router } from 'express';
import { prisma } from '../../config/database.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

export const ownerRouter = Router();

ownerRouter.use(authenticate, requireRole('BUSINESS_OWNER', 'ADMIN'));

ownerRouter.get('/analytics', async (req, res, next) => {
  try {
    const ownerId = req.user!.id;
    const now = new Date();
    const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const sixMonthsAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));

    const [businesses, allBookings, settledPayments, uniqueCustomers] = await Promise.all([
      prisma.business.findMany({
        where: { ownerId },
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          averageRating: true,
          reviewCount: true,
          viewCount: true,
          bookingCount: true,
        },
      }),
      prisma.booking.findMany({
        where: { business: { ownerId } },
        orderBy: [{ bookingDate: 'asc' }, { startTime: 'asc' }],
        include: {
          service: { select: { id: true, name: true } },
          customer: { select: { id: true, name: true, email: true } },
          business: { select: { id: true, name: true } },
        },
      }),
      prisma.payment.findMany({
        where: {
          business: { ownerId },
          status: { in: ['PAID', 'PARTIALLY_REFUNDED'] },
        },
        select: {
          amountCents: true,
          refundedAmountCents: true,
          paidAt: true,
          createdAt: true,
        },
      }),
      prisma.booking.findMany({
        where: { business: { ownerId } },
        distinct: ['customerId'],
        select: { customerId: true },
      }),
    ]);

    const totalRevenueCents = settledPayments.reduce(
      (sum, p) => sum + Math.max(0, p.amountCents - p.refundedAmountCents),
      0,
    );

    const monthlyRevenueCents = settledPayments
      .filter((p) => (p.paidAt ?? p.createdAt) >= startOfMonth)
      .reduce((sum, p) => sum + Math.max(0, p.amountCents - p.refundedAmountCents), 0);

    const todayStr = now.toISOString().slice(0, 10);
    const upcomingBookings = allBookings
      .filter(
        (b) =>
          (b.status === 'CONFIRMED' || b.status === 'PENDING') && b.bookingDate >= todayStr,
      )
      .slice(0, 8);

    const totalViews = businesses.reduce((s, b) => s + b.viewCount, 0);
    const totalReviews = businesses.reduce((s, b) => s + b.reviewCount, 0);
    const weightedRating =
      totalReviews > 0
        ? Math.round(
            (businesses.reduce((s, b) => s + b.averageRating * b.reviewCount, 0) / totalReviews) *
              10,
          ) / 10
        : 0;

    // Build 6-month revenue & booking chart series
    const monthBuckets = new Map<
      string,
      { month: string; revenue: number; bookings: number }
    >();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
      monthBuckets.set(key, { month: label, revenue: 0, bookings: 0 });
    }

    for (const b of allBookings) {
      if (b.createdAt < sixMonthsAgo || b.status === 'CANCELLED') continue;
      const key = b.bookingDate.slice(0, 7);
      const bucket = monthBuckets.get(key);
      if (bucket) {
        bucket.bookings += 1;
      }
    }

    for (const p of settledPayments) {
      const dt = p.paidAt ?? p.createdAt;
      if (dt < sixMonthsAgo) continue;
      const key = dt.toISOString().slice(0, 7);
      const bucket = monthBuckets.get(key);
      if (bucket) {
        bucket.revenue += Math.round((p.amountCents - p.refundedAmountCents) / 100);
      }
    }

    // Status breakdown
    const statusCounts = {
      PENDING: allBookings.filter((b) => b.status === 'PENDING').length,
      CONFIRMED: allBookings.filter((b) => b.status === 'CONFIRMED').length,
      COMPLETED: allBookings.filter((b) => b.status === 'COMPLETED').length,
      CANCELLED: allBookings.filter((b) => b.status === 'CANCELLED').length,
    };

    res.json({
      success: true,
      data: {
        kpis: {
          totalRevenueCents,
          monthlyRevenueCents,
          totalBookings: allBookings.length,
          upcomingBookingsCount: allBookings.filter(
            (b) =>
              (b.status === 'CONFIRMED' || b.status === 'PENDING') && b.bookingDate >= todayStr,
          ).length,
          uniqueCustomersCount: uniqueCustomers.length,
          averageRating: weightedRating,
          totalReviews,
          totalViews,
        },
        charts: {
          monthlySeries: Array.from(monthBuckets.values()),
          statusCounts,
        },
        listingPerformance: businesses,
        upcomingBookings,
      },
    });
  } catch (err) {
    next(err);
  }
});
