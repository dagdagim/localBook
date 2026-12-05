import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarDays, DollarSign, Eye, Star, Users } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Feedback';

interface OwnerAnalytics {
  kpis: {
    totalRevenueCents: number;
    monthlyRevenueCents: number;
    totalBookings: number;
    upcomingBookingsCount: number;
    uniqueCustomersCount: number;
    averageRating: number;
    totalReviews: number;
    totalViews: number;
  };
  charts: {
    monthlySeries: Array<{ month: string; revenue: number; bookings: number }>;
    statusCounts: Record<string, number>;
  };
  listingPerformance: Array<{
    id: string;
    name: string;
    slug: string;
    status: string;
    averageRating: number;
    reviewCount: number;
    viewCount: number;
    bookingCount: number;
  }>;
  upcomingBookings: Array<{
    id: string;
    referenceCode: string;
    bookingDate: string;
    startTime: string;
    status: string;
    customer: { name: string; email: string };
    service: { name: string };
    business: { name: string };
  }>;
}

export function OwnerOverviewPage() {
  const { t } = useI18n();
  const [data, setData] = useState<OwnerAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<OwnerAnalytics>('/owner/analytics')
      .then((res) => setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  if (!data) return null;

  const kpiCards = [
    {
      label: t.owner.revenueMonth,
      value: `$${(data.kpis.monthlyRevenueCents / 100).toLocaleString()}`,
      sub: `${t.owner.revenueTotal}: $${(data.kpis.totalRevenueCents / 100).toLocaleString()}`,
      icon: DollarSign,
    },
    {
      label: t.owner.upcomingCount,
      value: String(data.kpis.upcomingBookingsCount),
      sub: `${data.kpis.totalBookings} total reservations`,
      icon: CalendarDays,
    },
    {
      label: t.owner.uniqueCustomers,
      value: String(data.kpis.uniqueCustomersCount),
      sub: `${data.kpis.totalViews} ${t.owner.profileViews.toLowerCase()}`,
      icon: Users,
    },
    {
      label: t.owner.avgRating,
      value: data.kpis.averageRating > 0 ? data.kpis.averageRating.toFixed(1) : '—',
      sub: `${data.kpis.totalReviews} verified reviews`,
      icon: Star,
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-editorial text-3xl font-medium text-ink-primary">
          {t.owner.overview}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Live revenue, reservation volume, and listing engagement across your venues.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="rounded-card border border-border-hairline bg-elevated p-5 shadow-editorial"
            >
              <div className="flex items-center justify-between text-ink-muted">
                <span className="text-xs font-medium">{k.label}</span>
                <Icon className="h-4 w-4 text-accent" />
              </div>
              <p className="mt-2 font-editorial text-3xl font-medium text-ink-primary tabular-nums">
                {k.value}
              </p>
              <p className="mt-1 text-xs text-ink-muted tabular-nums">{k.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-card border border-border-hairline bg-elevated p-6 lg:col-span-8">
          <h2 className="font-editorial text-xl font-medium text-ink-primary">
            6-Month Revenue & Booking Volume
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">Settled USD revenue vs confirmed bookings</p>
          <div className="mt-6 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6E0D6" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#78726A' }} />
                <YAxis yAxisId="left" tick={{ fontSize: 12, fill: '#78726A' }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12, fill: '#78726A' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E6E0D6',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar yAxisId="left" dataKey="revenue" name="Revenue ($)" fill="#B84A2F" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar yAxisId="right" dataKey="bookings" name="Bookings" fill="#2A5C48" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-card border border-border-hairline bg-elevated p-6 lg:col-span-4">
          <h2 className="font-editorial text-xl font-medium text-ink-primary">
            Booking Breakdown
          </h2>
          <dl className="mt-5 space-y-3 text-xs">
            {Object.entries(data.charts.statusCounts).map(([status, count]) => (
              <div
                key={status}
                className="flex items-center justify-between border-b border-border-hairline pb-2.5"
              >
                <dt className="font-medium text-ink-secondary">{status}</dt>
                <dd className="font-semibold text-ink-primary tabular-nums">{count}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6">
            <Link to="/owner/bookings" className="text-xs font-semibold text-accent hover:underline">
              Manage booking queue →
            </Link>
          </div>
        </div>
      </div>

      {/* Listing Performance & Upcoming */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-card border border-border-hairline bg-elevated p-6 lg:col-span-6">
          <h2 className="font-editorial text-xl font-medium">Listing Performance</h2>
          <div className="mt-4 divide-y divide-border-hairline text-xs">
            {data.listingPerformance.map((l) => (
              <div key={l.id} className="flex items-center justify-between py-3">
                <div>
                  <Link to={`/businesses/${l.slug}`} className="font-semibold text-ink-primary hover:text-accent">
                    {l.name}
                  </Link>
                  <div className="mt-1 flex items-center gap-2 text-ink-muted">
                    <Badge tone={l.status === 'APPROVED' ? 'sage' : 'ochre'}>{l.status}</Badge>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Eye className="h-3 w-3" /> {l.viewCount}
                    </span>
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-semibold text-ink-primary">{l.bookingCount} bookings</p>
                  <p className="text-ink-muted">★ {l.averageRating.toFixed(1)} ({l.reviewCount})</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-card border border-border-hairline bg-elevated p-6 lg:col-span-6">
          <h2 className="font-editorial text-xl font-medium">Upcoming Reservations</h2>
          {data.upcomingBookings.length === 0 ? (
            <p className="mt-4 text-xs text-ink-muted">No upcoming reservations scheduled.</p>
          ) : (
            <div className="mt-4 divide-y divide-border-hairline text-xs">
              {data.upcomingBookings.map((b) => (
                <div key={b.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-semibold text-ink-primary">
                      {b.customer.name} · {b.service.name}
                    </p>
                    <p className="text-ink-muted">
                      {b.business.name} · {b.bookingDate} at {b.startTime}
                    </p>
                  </div>
                  <Badge tone={b.status === 'CONFIRMED' ? 'sage' : 'ochre'}>{b.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
