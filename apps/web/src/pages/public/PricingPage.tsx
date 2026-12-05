import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Sparkles } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiClientError, apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Feedback';

interface Plan {
  id: string;
  tier: 'FREE' | 'PROFESSIONAL' | 'BUSINESS';
  name: string;
  nameAm: string;
  description: string;
  descriptionAm: string;
  monthlyPriceCents: number;
  annualPriceCents: number;
  features: string[];
}

export function PricingPage() {
  const { user, refreshUser } = useAuth();
  const { t, pickLocalized } = useI18n();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [plans, setPlans] = useState<Plan[]>([]);
  const [interval, setInterval] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const [loading, setLoading] = useState(true);
  const [busyTier, setBusyTier] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<Plan[]>('/subscriptions/plans')
      .then((res) => setPlans(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const currentTier = user?.subscription?.plan?.tier;

  const handleSelectPlan = async (tier: Plan['tier']) => {
    if (!user) {
      navigate('/register?role=BUSINESS_OWNER');
      return;
    }
    if (user.role === 'CUSTOMER') {
      toast({
        tone: 'info',
        title: 'Business Owner account required',
        description: 'Register a Business Owner account to list venues and subscribe.',
      });
      return;
    }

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
      await refreshUser();
      toast({ tone: 'success', title: `Subscribed to ${tier} plan` });
      navigate('/owner/subscription');
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Checkout unavailable',
        description: err instanceof ApiClientError ? err.message : t.common.errorGeneric,
      });
    } finally {
      setBusyTier(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
          {t.nav.pricing}
        </p>
        <h1 className="mt-3 font-editorial text-4xl font-normal text-ink-primary sm:text-5xl">
          {t.pricing.title}
        </h1>
        <p className="mt-4 text-base text-ink-secondary">{t.pricing.subtitle}</p>

        <div className="mt-8 inline-flex rounded-md border border-border-hairline bg-elevated p-1">
          <button
            type="button"
            onClick={() => setInterval('MONTHLY')}
            className={clsx(
              'rounded px-4 py-1.5 text-xs font-semibold transition-colors',
              interval === 'MONTHLY'
                ? 'bg-ink-primary text-white'
                : 'text-ink-secondary hover:text-ink-primary',
            )}
          >
            {t.pricing.monthly}
          </button>
          <button
            type="button"
            onClick={() => setInterval('ANNUAL')}
            className={clsx(
              'rounded px-4 py-1.5 text-xs font-semibold transition-colors',
              interval === 'ANNUAL'
                ? 'bg-ink-primary text-white'
                : 'text-ink-secondary hover:text-ink-primary',
            )}
          >
            {t.pricing.annual}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      ) : (
        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          {plans.map((plan) => {
            const isPopular = plan.tier === 'PROFESSIONAL';
            const isCurrent = currentTier === plan.tier;
            const cents =
              interval === 'ANNUAL' ? plan.annualPriceCents : plan.monthlyPriceCents;

            return (
              <div
                key={plan.id}
                className={clsx(
                  'flex flex-col justify-between rounded-card border bg-elevated p-7',
                  isPopular
                    ? 'border-accent shadow-elevated ring-1 ring-accent/20'
                    : 'border-border-hairline shadow-editorial',
                )}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="font-editorial text-2xl font-medium text-ink-primary">
                      {pickLocalized(plan.name, plan.nameAm)}
                    </h2>
                    {isPopular && (
                      <Badge tone="accent">
                        <Sparkles className="h-3 w-3" />
                        {t.pricing.popular}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                    {pickLocalized(plan.description, plan.descriptionAm)}
                  </p>

                  <div className="mt-6 flex items-baseline gap-1 border-b border-border-hairline pb-6 tabular-nums">
                    <span className="font-editorial text-4xl font-medium text-ink-primary">
                      ${(cents / 100).toFixed(0)}
                    </span>
                    <span className="text-xs text-ink-muted">
                      {cents === 0
                        ? 'Forever'
                        : interval === 'ANNUAL'
                          ? t.pricing.perYear
                          : t.pricing.perMonth}
                    </span>
                  </div>

                  <ul className="mt-6 space-y-3">
                    {plan.features.map((f, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs text-ink-secondary">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sage" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  <Button
                    variant={isPopular ? 'primary' : 'outline'}
                    className="w-full"
                    disabled={isCurrent}
                    loading={busyTier === plan.tier}
                    onClick={() => handleSelectPlan(plan.tier)}
                  >
                    {isCurrent ? t.pricing.currentPlan : t.pricing.choosePlan}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
