import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ExternalLink, Sparkles } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiClientError, apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';

interface SubscriptionData {
  subscription: {
    id: string;
    billingInterval: string;
    status: string;
    currentPeriodEnd: string;
    cancelAtPeriodEnd: boolean;
    plan: {
      tier: string;
      name: string;
      maxListings: number;
      maxServicesPerListing: number;
      maxPhotosPerListing: number;
    };
    invoices: Array<{
      id: string;
      stripeInvoiceId: string;
      amountCents: number;
      currency: string;
      status: string;
      hostedInvoiceUrl?: string | null;
      periodStart: string;
      periodEnd: string;
    }>;
  } | null;
  plans: Array<{
    id: string;
    tier: 'FREE' | 'PROFESSIONAL' | 'BUSINESS';
    name: string;
    monthlyPriceCents: number;
    annualPriceCents: number;
    maxListings: number;
  }>;
  usage: { listingsUsed: number };
}

export function OwnerSubscriptionPage() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<SubscriptionData | null>(null);
  const [interval, setInterval] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const [busyTier, setBusyTier] = useState<string | null>(null);

  const load = useCallback(() => {
    apiRequest<SubscriptionData>('/subscriptions/mine')
      .then((res) => setData(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const checkoutState = searchParams.get('checkout');
    const sessionId = searchParams.get('session_id');
    if (!checkoutState) return;

    const clearCheckoutParams = () => {
      const next = new URLSearchParams(searchParams);
      next.delete('checkout');
      next.delete('session_id');
      setSearchParams(next, { replace: true });
    };

    if (checkoutState === 'cancelled') {
      toast({ tone: 'info', title: 'Subscription checkout cancelled' });
      clearCheckoutParams();
      return;
    }

    if (checkoutState === 'success' && sessionId) {
      apiRequest<SubscriptionData>('/subscriptions/verify-session', {
        method: 'POST',
        body: { sessionId },
      })
        .then((res) => {
          setData(res.data);
          toast({ tone: 'success', title: 'Subscription activated via Stripe Checkout' });
        })
        .catch((err) => {
          toast({
            tone: 'error',
            title: 'Subscription verification pending',
            description: err instanceof ApiClientError ? err.message : undefined,
          });
        })
        .finally(clearCheckoutParams);
    }
  }, [searchParams, setSearchParams, toast]);

  const handlePlanChange = async (tier: 'FREE' | 'PROFESSIONAL' | 'BUSINESS') => {
    setBusyTier(tier);
    try {
      const res = await apiRequest<{ checkoutUrl?: string | null }>('/subscriptions/checkout', {
        method: 'POST',
        body: { tier, billingInterval: interval },
      });
      if (res.data.checkoutUrl) {
        window.location.href = res.data.checkoutUrl;
        return;
      }
      toast({ tone: 'success', title: `Plan updated to ${tier}` });
      load();
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Billing action unavailable',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setBusyTier(null);
    }
  };

  const handleCancel = async () => {
    try {
      await apiRequest('/subscriptions/cancel', { method: 'POST' });
      toast({ tone: 'info', title: 'Subscription set to cancel at period end' });
      load();
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Error',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  const handleResume = async () => {
    await apiRequest('/subscriptions/resume', { method: 'POST' });
    toast({ tone: 'success', title: 'Subscription renewed' });
    load();
  };

  const handlePortal = async () => {
    try {
      const res = await apiRequest<{ url: string }>('/subscriptions/portal', { method: 'POST' });
      window.location.href = res.data.url;
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Billing Portal unavailable',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  const sub = data?.subscription;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-ink-primary">
            {t.owner.subscription}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Manage your LocalBook subscription tier, Stripe billing portal, and invoices.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handlePortal}>
          Open Stripe Billing Portal
        </Button>
      </div>

      {sub && (
        <div className="rounded-card border border-border-hairline bg-elevated p-6 shadow-editorial">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Badge tone="accent">
                  <Sparkles className="h-3 w-3" />
                  {sub.plan.name}
                </Badge>
                <Badge tone={sub.status === 'ACTIVE' ? 'sage' : 'ochre'}>{sub.status}</Badge>
                {sub.cancelAtPeriodEnd && <Badge tone="crimson">Cancels at Period End</Badge>}
              </div>
              <p className="mt-3 text-sm text-ink-secondary tabular-nums">
                Listings used: <strong>{data?.usage.listingsUsed}</strong> / {sub.plan.maxListings} ·
                Max services/listing: {sub.plan.maxServicesPerListing} · Max photos/listing:{' '}
                {sub.plan.maxPhotosPerListing}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Current period ends {new Date(sub.currentPeriodEnd).toLocaleDateString()} (
                {sub.billingInterval})
              </p>
            </div>
            <div className="flex gap-2">
              {sub.plan.tier !== 'FREE' && !sub.cancelAtPeriodEnd && (
                <Button variant="outline" size="sm" onClick={handleCancel}>
                  Cancel Renewal
                </Button>
              )}
              {sub.cancelAtPeriodEnd && (
                <Button variant="primary" size="sm" onClick={handleResume}>
                  Resume Renewal
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Upgrade / Switch Plans */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-editorial text-2xl font-medium">Available Plans</h2>
          <div className="inline-flex rounded-md border border-border-hairline bg-elevated p-1 text-xs">
            <button
              type="button"
              onClick={() => setInterval('MONTHLY')}
              className={`rounded px-3 py-1 font-medium ${
                interval === 'MONTHLY' ? 'bg-ink-primary text-white' : 'text-ink-secondary'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setInterval('ANNUAL')}
              className={`rounded px-3 py-1 font-medium ${
                interval === 'ANNUAL' ? 'bg-ink-primary text-white' : 'text-ink-secondary'
              }`}
            >
              Annual
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {(data?.plans ?? []).map((p) => {
            const isCurrent = sub?.plan.tier === p.tier;
            const cents = interval === 'ANNUAL' ? p.annualPriceCents : p.monthlyPriceCents;
            return (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-card border border-border-hairline bg-elevated p-5"
              >
                <div>
                  <h3 className="font-editorial text-xl font-medium">{p.name}</h3>
                  <p className="mt-2 font-editorial text-3xl tabular-nums">
                    ${(cents / 100).toFixed(0)}
                    <span className="font-sans text-xs text-ink-muted">
                      /{interval === 'ANNUAL' ? 'yr' : 'mo'}
                    </span>
                  </p>
                  <p className="mt-2 text-xs text-ink-secondary">Up to {p.maxListings} listing(s)</p>
                </div>
                <Button
                  className="mt-5 w-full"
                  variant={isCurrent ? 'outline' : 'primary'}
                  disabled={isCurrent}
                  loading={busyTier === p.tier}
                  onClick={() => handlePlanChange(p.tier)}
                >
                  {isCurrent ? 'Current Plan' : `Switch to ${p.name}`}
                </Button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Invoices */}
      <div className="rounded-card border border-border-hairline bg-elevated p-6">
        <h2 className="font-editorial text-xl font-medium">Billing Invoices</h2>
        {(sub?.invoices ?? []).length === 0 ? (
          <p className="mt-2 text-xs text-ink-muted">No subscription invoices issued yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-border-hairline text-xs">
            {sub!.invoices.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between py-3">
                <div>
                  <span className="font-mono font-semibold">{inv.stripeInvoiceId}</span>
                  <span className="ml-3 text-ink-muted">
                    {new Date(inv.periodStart).toLocaleDateString()} –{' '}
                    {new Date(inv.periodEnd).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="font-semibold">
                    ${(inv.amountCents / 100).toFixed(2)} {inv.currency}
                  </span>
                  <Badge tone="sage">{inv.status}</Badge>
                  {inv.hostedInvoiceUrl && (
                    <a
                      href={inv.hostedInvoiceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-accent hover:underline"
                    >
                      PDF <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
