import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, XCircle } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/Feedback';

interface OwnerBookingRow {
  id: string;
  referenceCode: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  guestCount: number;
  totalAmountCents: number;
  status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  paymentStatus: string;
  customerNotes?: string | null;
  customer: { id: string; name: string; email: string; phone?: string | null };
  business: { id: string; name: string };
  service: { id: string; name: string; durationMinutes: number };
}

export function OwnerBookingsPage() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [bookings, setBookings] = useState<OwnerBookingRow[]>([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    const q = status ? `?status=${status}` : '';
    apiRequest<OwnerBookingRow[]>(`/bookings/owner${q}`)
      .then((res) => setBookings(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (bookingId: string, nextStatus: string) => {
    await apiRequest(`/bookings/${bookingId}/status`, {
      method: 'PATCH',
      body: { status: nextStatus },
    });
    toast({ tone: 'success', title: `Booking marked ${nextStatus}` });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-ink-primary">
            {t.owner.bookings}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Confirm incoming reservations, mark completed visits, or cancel with guest alerts.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((s) => (
            <button
              key={s || 'all'}
              type="button"
              onClick={() => setStatus(s)}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                status === s
                  ? 'border-ink-primary bg-ink-primary text-white'
                  : 'border-border-hairline bg-elevated text-ink-secondary'
              }`}
            >
              {s || 'All'}
            </button>
          ))}
        </div>
      </div>

      {!loading && bookings.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No reservations in this view"
          description="Guest reservations matching the selected status will appear here."
        />
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="flex flex-col justify-between gap-4 rounded-card border border-border-hairline bg-elevated p-5 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-ink-muted">
                    {b.referenceCode}
                  </span>
                  <Badge
                    tone={
                      b.status === 'CONFIRMED'
                        ? 'sage'
                        : b.status === 'PENDING'
                          ? 'ochre'
                          : b.status === 'CANCELLED'
                            ? 'crimson'
                            : 'neutral'
                    }
                  >
                    {b.status}
                  </Badge>
                  <Badge tone={b.paymentStatus === 'PAID' ? 'sage' : 'neutral'}>
                    {b.paymentStatus}
                  </Badge>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-ink-primary">
                  {b.customer.name} · {b.service.name}
                </p>
                <p className="text-xs text-ink-secondary">
                  {b.business.name} · {b.bookingDate} ({b.startTime}–{b.endTime}) · {b.guestCount}{' '}
                  guest(s) · ${(b.totalAmountCents / 100).toFixed(2)}
                </p>
                {b.customerNotes && (
                  <p className="mt-1 text-xs italic text-ink-muted">Note: “{b.customerNotes}”</p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {b.status === 'PENDING' && (
                  <Button size="sm" onClick={() => updateStatus(b.id, 'CONFIRMED')}>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Confirm
                  </Button>
                )}
                {b.status === 'CONFIRMED' && (
                  <Button size="sm" variant="secondary" onClick={() => updateStatus(b.id, 'COMPLETED')}>
                    Mark Completed
                  </Button>
                )}
                {(b.status === 'PENDING' || b.status === 'CONFIRMED') && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-crimson"
                    onClick={() => updateStatus(b.id, 'CANCELLED')}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Cancel
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
