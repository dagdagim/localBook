import React, { useEffect, useState } from 'react';
import { ExternalLink, RotateCcw } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiClientError, apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';

interface TransactionRow {
  id: string;
  amountCents: number;
  refundedAmountCents: number;
  currency: string;
  status: string;
  stripePaymentIntentId?: string | null;
  receiptUrl?: string | null;
  createdAt: string;
  booking: { referenceCode: string; bookingDate: string; service: { name: string } };
  user: { name: string; email: string };
  business: { name: string };
}

export function OwnerTransactionsPage() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [items, setItems] = useState<TransactionRow[]>([]);
  const [summary, setSummary] = useState({ grossCents: 0, refundedCents: 0, netCents: 0 });
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = () => {
    apiRequest<{ items: TransactionRow[]; summary: typeof summary }>('/payments/owner')
      .then((res) => {
        setItems(res.data.items);
        setSummary(res.data.summary);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleRefund = async (paymentId: string) => {
    setBusyId(paymentId);
    try {
      await apiRequest(`/payments/${paymentId}/refund`, {
        method: 'POST',
        body: { reason: 'Owner initiated refund' },
      });
      toast({ tone: 'success', title: 'Stripe refund processed' });
      load();
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Refund failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl font-medium text-ink-primary">
          {t.owner.transactions}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Track settled Stripe payments, net payout balances, and issue refunds.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-card border border-border-hairline bg-elevated p-5">
          <span className="text-xs text-ink-muted">Gross Settled</span>
          <p className="mt-1 font-editorial text-3xl tabular-nums">
            ${(summary.grossCents / 100).toFixed(2)}
          </p>
        </div>
        <div className="rounded-card border border-border-hairline bg-elevated p-5">
          <span className="text-xs text-ink-muted">Refunded</span>
          <p className="mt-1 font-editorial text-3xl text-crimson tabular-nums">
            ${(summary.refundedCents / 100).toFixed(2)}
          </p>
        </div>
        <div className="rounded-card border border-border-hairline bg-elevated p-5">
          <span className="text-xs text-ink-muted">Net Volume</span>
          <p className="mt-1 font-editorial text-3xl text-sage tabular-nums">
            ${(summary.netCents / 100).toFixed(2)}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-card border border-border-hairline bg-elevated p-5">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border-hairline text-ink-muted">
            <tr>
              <th className="py-2.5 pr-4 font-semibold">Ref</th>
              <th className="py-2.5 pr-4 font-semibold">Guest</th>
              <th className="py-2.5 pr-4 font-semibold">Venue / Service</th>
              <th className="py-2.5 pr-4 font-semibold">Amount</th>
              <th className="py-2.5 pr-4 font-semibold">Status</th>
              <th className="py-2.5 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {items.map((p) => (
              <tr key={p.id}>
                <td className="py-3 pr-4 font-mono font-semibold">{p.booking.referenceCode}</td>
                <td className="py-3 pr-4">
                  <p className="font-medium text-ink-primary">{p.user.name}</p>
                  <p className="text-[11px] text-ink-muted">{p.user.email}</p>
                </td>
                <td className="py-3 pr-4">
                  <p className="font-medium">{p.business.name}</p>
                  <p className="text-[11px] text-ink-muted">{p.booking.service.name}</p>
                </td>
                <td className="py-3 pr-4 font-semibold tabular-nums">
                  ${(p.amountCents / 100).toFixed(2)} {p.currency}
                </td>
                <td className="py-3 pr-4">
                  <Badge
                    tone={
                      p.status === 'PAID'
                        ? 'sage'
                        : p.status === 'REFUNDED'
                          ? 'crimson'
                          : 'neutral'
                    }
                  >
                    {p.status}
                  </Badge>
                </td>
                <td className="py-3">
                  <div className="flex items-center gap-2">
                    {p.receiptUrl && (
                      <a
                        href={p.receiptUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-accent hover:underline"
                      >
                        Receipt <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {p.status === 'PAID' && p.stripePaymentIntentId && (
                      <Button
                        variant="outline"
                        size="sm"
                        loading={busyId === p.id}
                        onClick={() => handleRefund(p.id)}
                      >
                        <RotateCcw className="h-3 w-3" />
                        Refund
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
