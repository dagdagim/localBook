import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Building2, CalendarDays, DollarSign, ShieldAlert, Users } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Feedback';

interface AdminOverviewData {
  kpis: {
    gmvCents: number;
    subscriptionMrrCents: number;
    totalUsers: number;
    totalBusinesses: number;
    pendingApprovals: number;
    totalBookings: number;
    activeSubscriptions: number;
  };
  breakdowns: {
    categories: Array<{ name: string; businesses: number }>;
  };
  monthlySeries: Array<{ month: string; gmv: number; bookings: number }>;
  recentAuditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    createdAt: string;
    actor?: { name: string; email: string } | null;
  }>;
}

export function AdminOverviewPage() {
  const { t } = useI18n();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<AdminOverviewData>('/admin/overview')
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

  const cards = [
    {
      label: 'Platform GMV',
      value: `$${(data.kpis.gmvCents / 100).toLocaleString()}`,
      sub: `Est. MRR: $${(data.kpis.subscriptionMrrCents / 100).toLocaleString()}`,
      icon: DollarSign,
    },
    {
      label: 'Businesses',
      value: String(data.kpis.totalBusinesses),
      sub: `${data.kpis.pendingApprovals} awaiting approval`,
      icon: Building2,
    },
    {
      label: 'Platform Bookings',
      value: String(data.kpis.totalBookings),
      sub: `${data.kpis.activeSubscriptions} active owner plans`,
      icon: CalendarDays,
    },
    {
      label: 'Registered Users',
      value: String(data.kpis.totalUsers),
      sub: 'Customers, owners & admins',
      icon: Users,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-ink-primary">
            {t.admin.overview}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Real-time marketplace liquidity, approvals queue, and audit activity.
          </p>
        </div>
        {data.kpis.pendingApprovals > 0 && (
          <Link
            to="/admin/businesses?status=PENDING_REVIEW"
            className="inline-flex items-center gap-2 rounded-full border border-ochre/30 bg-ochre-soft px-3.5 py-1.5 text-xs font-semibold text-ochre"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            {data.kpis.pendingApprovals} venue(s) pending review →
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="rounded-card border border-border-hairline bg-elevated p-5 shadow-editorial"
            >
              <div className="flex items-center justify-between text-ink-muted">
                <span className="text-xs font-medium">{c.label}</span>
                <Icon className="h-4 w-4 text-accent" />
              </div>
              <p className="mt-2 font-editorial text-3xl font-medium text-ink-primary tabular-nums">
                {c.value}
              </p>
              <p className="mt-1 text-xs text-ink-muted tabular-nums">{c.sub}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-card border border-border-hairline bg-elevated p-6 lg:col-span-7">
          <h2 className="font-editorial text-xl font-medium">Platform GMV Growth</h2>
          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6E0D6" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#78726A' }} />
                <YAxis tick={{ fontSize: 12, fill: '#78726A' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="gmv"
                  name="GMV ($)"
                  stroke="#B84A2F"
                  fill="#B84A2F"
                  fillOpacity={0.14}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-card border border-border-hairline bg-elevated p-6 lg:col-span-5">
          <h2 className="font-editorial text-xl font-medium">Venues by Category</h2>
          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.breakdowns.categories} margin={{ bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6E0D6" />
                <XAxis
                  dataKey="name"
                  interval={0}
                  tickFormatter={(v: string) => v.split(' ')[0] ?? v}
                  tick={{ fontSize: 11, fill: '#78726A' }}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#78726A' }} />
                <Tooltip />
                <Bar
                  dataKey="businesses"
                  name="Listings"
                  fill="#2A5C48"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-card border border-border-hairline bg-elevated p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-xl font-medium">Recent Audit Trail</h2>
          <Link to="/admin/audit-logs" className="text-xs font-semibold text-accent hover:underline">
            View all logs →
          </Link>
        </div>
        <div className="mt-4 divide-y divide-border-hairline text-xs">
          {data.recentAuditLogs.map((log) => (
            <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="flex items-center gap-2.5">
                <Badge tone="neutral">{log.action}</Badge>
                <span className="text-ink-primary">
                  {log.entityType} ({log.entityId.slice(0, 8)})
                </span>
                <span className="text-ink-muted">by {log.actor?.email ?? 'System'}</span>
              </div>
              <span className="text-ink-muted tabular-nums">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
