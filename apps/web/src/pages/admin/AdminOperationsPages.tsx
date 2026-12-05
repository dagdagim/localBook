import React, { useEffect, useState } from 'react';
import { BellRing, Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';

export function AdminBookingsPage() {
  const { t } = useI18n();
  const [items, setItems] = useState<
    Array<{
      id: string;
      referenceCode: string;
      bookingDate: string;
      startTime: string;
      totalAmountCents: number;
      status: string;
      paymentStatus: string;
      customer: { name: string; email: string };
      business: { name: string; city: string };
      service: { name: string };
    }>
  >([]);

  useEffect(() => {
    apiRequest<typeof items>('/admin/bookings')
      .then((res) => setItems(res.data))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="font-editorial text-3xl font-medium text-ink-primary">{t.admin.bookings}</h1>
      <div className="overflow-x-auto rounded-card border border-border-hairline bg-elevated p-5">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border-hairline text-ink-muted">
            <tr>
              <th className="py-2 pr-4 font-semibold">Ref</th>
              <th className="py-2 pr-4 font-semibold">Guest</th>
              <th className="py-2 pr-4 font-semibold">Venue</th>
              <th className="py-2 pr-4 font-semibold">Schedule</th>
              <th className="py-2 pr-4 font-semibold">Amount</th>
              <th className="py-2 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {items.map((b) => (
              <tr key={b.id}>
                <td className="py-3 pr-4 font-mono font-semibold">{b.referenceCode}</td>
                <td className="py-3 pr-4">{b.customer.name}</td>
                <td className="py-3 pr-4">
                  {b.business.name} ({b.business.city})
                </td>
                <td className="py-3 pr-4 tabular-nums">
                  {b.bookingDate} · {b.startTime}
                </td>
                <td className="py-3 pr-4 tabular-nums">${(b.totalAmountCents / 100).toFixed(2)}</td>
                <td className="py-3">
                  <Badge tone={b.status === 'CONFIRMED' || b.status === 'COMPLETED' ? 'sage' : 'neutral'}>
                    {b.status}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminFinancePage() {
  const [txs, setTxs] = useState<
    Array<{
      id: string;
      amountCents: number;
      currency: string;
      status: string;
      createdAt: string;
      user: { name: string };
      business: { name: string };
      booking: { referenceCode: string };
    }>
  >([]);
  const [subs, setSubs] = useState<
    Array<{
      id: string;
      billingInterval: string;
      status: string;
      currentPeriodEnd: string;
      user: { name: string; email: string };
      plan: { name: string; tier: string };
    }>
  >([]);

  useEffect(() => {
    apiRequest<typeof txs>('/admin/transactions').then((r) => setTxs(r.data)).catch(() => {});
    apiRequest<typeof subs>('/admin/subscriptions').then((r) => setSubs(r.data)).catch(() => {});
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-editorial text-3xl font-medium text-ink-primary">
          Transactions & Subscriptions
        </h1>
      </div>

      <div className="rounded-card border border-border-hairline bg-elevated p-5">
        <h2 className="font-editorial text-xl font-medium">Owner Subscriptions</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-hairline text-ink-muted">
              <tr>
                <th className="py-2 pr-4">Owner</th>
                <th className="py-2 pr-4">Plan</th>
                <th className="py-2 pr-4">Interval</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Renewal Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {subs.map((s) => (
                <tr key={s.id}>
                  <td className="py-3 pr-4">
                    <span className="font-medium">{s.user.name}</span>
                    <span className="ml-2 text-ink-muted">{s.user.email}</span>
                  </td>
                  <td className="py-3 pr-4">
                    <Badge tone="accent">{s.plan.name}</Badge>
                  </td>
                  <td className="py-3 pr-4">{s.billingInterval}</td>
                  <td className="py-3 pr-4">
                    <Badge tone={s.status === 'ACTIVE' ? 'sage' : 'ochre'}>{s.status}</Badge>
                  </td>
                  <td className="py-3 tabular-nums">
                    {new Date(s.currentPeriodEnd).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-card border border-border-hairline bg-elevated p-5">
        <h2 className="font-editorial text-xl font-medium">Booking Payments</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-hairline text-ink-muted">
              <tr>
                <th className="py-2 pr-4">Ref</th>
                <th className="py-2 pr-4">Customer</th>
                <th className="py-2 pr-4">Venue</th>
                <th className="py-2 pr-4">Amount</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {txs.map((tx) => (
                <tr key={tx.id}>
                  <td className="py-3 pr-4 font-mono font-semibold">{tx.booking.referenceCode}</td>
                  <td className="py-3 pr-4">{tx.user.name}</td>
                  <td className="py-3 pr-4">{tx.business.name}</td>
                  <td className="py-3 pr-4 tabular-nums">
                    ${(tx.amountCents / 100).toFixed(2)} {tx.currency}
                  </td>
                  <td className="py-3">
                    <Badge tone={tx.status === 'PAID' ? 'sage' : 'neutral'}>{tx.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminReviewsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<
    Array<{
      id: string;
      rating: number;
      title: string;
      comment: string;
      status: string;
      customer: { name: string };
      business: { name: string };
    }>
  >([]);

  const load = () => {
    apiRequest<typeof items>('/admin/reviews').then((r) => setItems(r.data)).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const setStatus = async (id: string, status: 'PUBLISHED' | 'FLAGGED' | 'HIDDEN') => {
    await apiRequest(`/admin/reviews/${id}`, {
      method: 'PATCH',
      body: { status },
    });
    toast({ tone: 'success', title: `Review set to ${status}` });
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="font-editorial text-3xl font-medium text-ink-primary">Review Moderation</h1>
      <div className="space-y-3">
        {items.map((r) => (
          <div
            key={r.id}
            className="flex flex-col justify-between gap-4 rounded-card border border-border-hairline bg-elevated p-5 sm:flex-row sm:items-center"
          >
            <div>
              <div className="flex items-center gap-2">
                <Badge tone={r.status === 'PUBLISHED' ? 'sage' : 'crimson'}>{r.status}</Badge>
                <span className="text-xs font-semibold text-accent">{r.business.name}</span>
                <span className="text-xs text-ink-muted">★ {r.rating} by {r.customer.name}</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold">{r.title}</p>
              <p className="text-xs text-ink-secondary">{r.comment}</p>
            </div>
            <div className="flex gap-2 shrink-0">
              {r.status !== 'PUBLISHED' && (
                <Button size="sm" variant="outline" onClick={() => setStatus(r.id, 'PUBLISHED')}>
                  Publish
                </Button>
              )}
              {r.status !== 'HIDDEN' && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-crimson"
                  onClick={() => setStatus(r.id, 'HIDDEN')}
                >
                  Hide
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<
    Array<{
      id: string;
      action: string;
      actorRole?: string | null;
      entityType: string;
      entityId: string;
      ipAddress?: string | null;
      createdAt: string;
      actor?: { email: string } | null;
    }>
  >([]);

  useEffect(() => {
    apiRequest<typeof logs>('/admin/audit-logs').then((r) => setLogs(r.data)).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="font-editorial text-3xl font-medium text-ink-primary">Audit Logs</h1>
      <div className="overflow-x-auto rounded-card border border-border-hairline bg-elevated p-5">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border-hairline text-ink-muted">
            <tr>
              <th className="py-2 pr-4">Timestamp</th>
              <th className="py-2 pr-4">Action</th>
              <th className="py-2 pr-4">Actor</th>
              <th className="py-2 pr-4">Entity</th>
              <th className="py-2">IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="py-2.5 pr-4 tabular-nums text-ink-muted">
                  {new Date(l.createdAt).toLocaleString()}
                </td>
                <td className="py-2.5 pr-4">
                  <Badge tone="neutral">{l.action}</Badge>
                </td>
                <td className="py-2.5 pr-4">{l.actor?.email || l.actorRole || 'System'}</td>
                <td className="py-2.5 pr-4 font-mono">
                  {l.entityType}:{l.entityId.slice(0, 8)}
                </td>
                <td className="py-2.5 text-ink-muted">{l.ipAddress || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminSettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<
    Array<{ key: string; value: unknown; description?: string | null }>
  >([]);

  useEffect(() => {
    apiRequest<typeof settings>('/admin/settings').then((r) => setSettings(r.data)).catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/admin/settings', {
      method: 'PUT',
      body: { settings },
    });
    toast({ tone: 'success', title: 'Platform settings saved' });
  };

  const handleRunReminders = async () => {
    const res = await apiRequest<{ remindersSent: number }>('/bookings/reminders/dispatch', {
      method: 'POST',
    });
    toast({
      tone: 'info',
      title: `Reminder job completed`,
      description: `${res.data.remindersSent} reminder notification(s) dispatched.`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-editorial text-3xl font-medium text-ink-primary">Platform Settings</h1>
        <Button variant="outline" size="sm" onClick={handleRunReminders}>
          <BellRing className="h-3.5 w-3.5" />
          Trigger 24h Reminder Batch
        </Button>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-card border border-border-hairline bg-elevated p-6"
      >
        {settings.map((s, idx) => (
          <div
            key={s.key}
            className="grid grid-cols-1 items-center gap-3 border-b border-border-hairline pb-4 sm:grid-cols-12"
          >
            <div className="sm:col-span-5">
              <p className="font-mono text-xs font-semibold text-ink-primary">{s.key}</p>
              {s.description && <p className="text-[11px] text-ink-muted">{s.description}</p>}
            </div>
            <div className="sm:col-span-7">
              {typeof s.value === 'boolean' ? (
                <label className="inline-flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={s.value}
                    onChange={(e) => {
                      const next = [...settings];
                      next[idx] = { ...s, value: e.target.checked };
                      setSettings(next);
                    }}
                  />
                  <span>Enabled</span>
                </label>
              ) : (
                <input
                  type={typeof s.value === 'number' ? 'number' : 'text'}
                  value={String(s.value ?? '')}
                  onChange={(e) => {
                    const next = [...settings];
                    next[idx] = {
                      ...s,
                      value: typeof s.value === 'number' ? Number(e.target.value) : e.target.value,
                    };
                    setSettings(next);
                  }}
                  className="w-full rounded-md border border-border-hairline px-3 py-2 text-xs"
                />
              )}
            </div>
          </div>
        ))}
        <Button type="submit">Save Settings</Button>
      </form>
    </div>
  );
}

export function AdminReportsPage() {
  const { toast } = useToast();
  const [report, setReport] = useState<{
    cities: Array<{ city: string; venues: number; avgRating: number }>;
    categoryRevenue: Array<{ category: string; netRevenueDollars: number }>;
    topBusinesses: Array<{
      id: string;
      name: string;
      city: string;
      bookingCount: number;
      averageRating: number;
      viewCount: number;
      netRevenueCents: number;
      category: { name: string };
    }>;
    inquiries: Array<{
      id: string;
      name: string;
      email: string;
      subject: string;
      message: string;
      status: string;
      createdAt: string;
    }>;
  } | null>(null);

  const load = () => {
    apiRequest<typeof report>('/admin/reports/summary')
      .then((res) => setReport(res.data))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const exportCsv = () => {
    if (!report) return;
    const rows = [
      ['Business', 'Category', 'City', 'Bookings', 'Views', 'Rating', 'NetRevenueUSD'],
      ...report.topBusinesses.map((b) => [
        `"${b.name.replace(/"/g, '""')}"`,
        `"${b.category.name}"`,
        `"${b.city}"`,
        String(b.bookingCount),
        String(b.viewCount),
        b.averageRating.toFixed(1),
        (b.netRevenueCents / 100).toFixed(2),
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `localbook-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleInquiryStatus = async (id: string, current: string) => {
    const next = current === 'RESOLVED' ? 'OPEN' : 'RESOLVED';
    await apiRequest(`/admin/inquiries/${id}`, {
      method: 'PATCH',
      body: { status: next },
    });
    toast({ tone: 'success', title: `Ticket marked ${next}` });
    load();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-ink-primary">
            Reports, Analytics & Support
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            City liquidity, net revenue by category, exportable venue metrics, and support inbox.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={exportCsv} disabled={!report}>
          <Download className="h-3.5 w-3.5" />
          Export CSV Report
        </Button>
      </div>

      {report && (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-card border border-border-hairline bg-elevated p-6 lg:col-span-7">
              <h2 className="font-editorial text-xl font-medium">Net Revenue by Category (USD)</h2>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.categoryRevenue}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E6E0D6" />
                    <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#78726A' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#78726A' }} />
                    <Tooltip />
                    <Bar
                      dataKey="netRevenueDollars"
                      name="Net Revenue ($)"
                      fill="#B84A2F"
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-card border border-border-hairline bg-elevated p-6 lg:col-span-5">
              <h2 className="font-editorial text-xl font-medium">Cities Performance</h2>
              <div className="mt-4 divide-y divide-border-hairline text-xs">
                {report.cities.map((c) => (
                  <div key={c.city} className="flex items-center justify-between py-3">
                    <span className="font-semibold text-ink-primary">{c.city}</span>
                    <span className="tabular-nums text-ink-secondary">
                      {c.venues} venues · ★ {c.avgRating.toFixed(1)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-card border border-border-hairline bg-elevated p-6">
            <h2 className="font-editorial text-xl font-medium">Top Performing Venues</h2>
            <table className="mt-4 w-full text-left text-xs">
              <thead className="border-b border-border-hairline text-ink-muted">
                <tr>
                  <th className="py-2 pr-4">Venue</th>
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4">City</th>
                  <th className="py-2 pr-4">Bookings</th>
                  <th className="py-2 pr-4">Views</th>
                  <th className="py-2 pr-4">Rating</th>
                  <th className="py-2">Net Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {report.topBusinesses.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 pr-4 font-semibold text-ink-primary">{b.name}</td>
                    <td className="py-2.5 pr-4">{b.category.name}</td>
                    <td className="py-2.5 pr-4">{b.city}</td>
                    <td className="py-2.5 pr-4 tabular-nums">{b.bookingCount}</td>
                    <td className="py-2.5 pr-4 tabular-nums">{b.viewCount}</td>
                    <td className="py-2.5 pr-4 tabular-nums">★ {b.averageRating.toFixed(1)}</td>
                    <td className="py-2.5 font-semibold tabular-nums">
                      ${(b.netRevenueCents / 100).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-card border border-border-hairline bg-elevated p-6">
            <h2 className="font-editorial text-xl font-medium">Support Inquiries</h2>
            {report.inquiries.length === 0 ? (
              <p className="mt-3 text-xs text-ink-muted">No support inquiries submitted yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {report.inquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="flex flex-col justify-between gap-3 rounded-md border border-border-hairline p-4 text-xs sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge tone={inq.status === 'RESOLVED' ? 'sage' : 'ochre'}>
                          {inq.status}
                        </Badge>
                        <span className="font-semibold text-ink-primary">{inq.subject}</span>
                      </div>
                      <p className="mt-1 text-ink-secondary">{inq.message}</p>
                      <p className="mt-1 text-[11px] text-ink-muted">
                        From {inq.name} ({inq.email})
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleInquiryStatus(inq.id, inq.status)}
                    >
                      {inq.status === 'RESOLVED' ? 'Reopen' : 'Resolve'}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

