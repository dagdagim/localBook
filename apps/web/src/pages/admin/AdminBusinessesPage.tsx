import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Sparkles, XCircle } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Textarea } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';

interface AdminBizRow {
  id: string;
  name: string;
  slug: string;
  city: string;
  neighborhood: string;
  status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  isFeatured: boolean;
  category: { name: string };
  owner: { name: string; email: string };
  _count: { services: number; bookings: number; reviews: number };
}

export function AdminBusinessesPage() {
  const { t } = useI18n();
  const { toast } = useToast();

  const [items, setItems] = useState<AdminBizRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [rejectTarget, setRejectTarget] = useState<AdminBizRow | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (search.trim()) params.set('q', search.trim());
    apiRequest<AdminBizRow[]>(`/admin/businesses?${params.toString()}`)
      .then((res) => setItems(res.data))
      .catch(() => {});
  }, [statusFilter, search]);

  useEffect(() => {
    load();
  }, [load]);

  const moderate = async (
    id: string,
    payload: { status: AdminBizRow['status']; rejectionReason?: string; isFeatured?: boolean },
  ) => {
    await apiRequest(`/admin/businesses/${id}/moderate`, {
      method: 'PATCH',
      body: payload,
    });
    toast({ tone: 'success', title: `Business updated (${payload.status})` });
    load();
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    await moderate(rejectTarget.id, { status: 'REJECTED', rejectionReason: rejectReason });
    setRejectTarget(null);
    setRejectReason('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl font-medium text-ink-primary">
          {t.admin.businesses}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Review pending submissions, approve or suspend venues, and curate featured spotlights.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED'].map((s) => (
            <button
              key={s || 'all'}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                statusFilter === s
                  ? 'border-ink-primary bg-ink-primary text-white'
                  : 'border-border-hairline bg-elevated text-ink-secondary'
              }`}
            >
              {s || 'All'}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search venue, city, owner email..."
          className="w-64 rounded-md border border-border-hairline bg-elevated px-3 py-1.5 text-xs focus:border-accent focus:outline-none"
        />
      </div>

      <div className="space-y-3">
        {items.map((b) => (
          <div
            key={b.id}
            className="flex flex-col justify-between gap-4 rounded-card border border-border-hairline bg-elevated p-5 sm:flex-row sm:items-center"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-editorial text-xl font-medium text-ink-primary">{b.name}</h2>
                <Badge
                  tone={
                    b.status === 'APPROVED'
                      ? 'sage'
                      : b.status === 'PENDING_REVIEW'
                        ? 'ochre'
                        : 'crimson'
                  }
                >
                  {b.status}
                </Badge>
                {b.isFeatured && (
                  <Badge tone="accent">
                    <Sparkles className="h-3 w-3" />
                    Featured
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-xs text-ink-secondary">
                {b.category.name} · {b.neighborhood}, {b.city} · Owner: {b.owner.name} (
                {b.owner.email})
              </p>
              <p className="mt-1 text-[11px] text-ink-muted tabular-nums">
                {b._count.services} services · {b._count.bookings} bookings · {b._count.reviews} reviews
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {b.status !== 'APPROVED' && (
                <Button size="sm" onClick={() => moderate(b.id, { status: 'APPROVED' })}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t.common.approve}
                </Button>
              )}
              {b.status === 'PENDING_REVIEW' && (
                <Button size="sm" variant="outline" onClick={() => setRejectTarget(b)}>
                  <XCircle className="h-3.5 w-3.5" />
                  {t.common.reject}
                </Button>
              )}
              {b.status === 'APPROVED' && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      moderate(b.id, { status: 'APPROVED', isFeatured: !b.isFeatured })
                    }
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {b.isFeatured ? 'Unfeature' : 'Feature'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-crimson"
                    onClick={() =>
                      moderate(b.id, {
                        status: 'SUSPENDED',
                        rejectionReason: 'Suspended by platform admin',
                      })
                    }
                  >
                    {t.common.suspend}
                  </Button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject ${rejectTarget?.name || ''}`}
      >
        <form onSubmit={handleRejectSubmit} className="space-y-4">
          <Textarea
            label="Reason sent to business owner"
            required
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Missing accurate street address or service pricing..."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" variant="danger">
              Confirm Rejection
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
