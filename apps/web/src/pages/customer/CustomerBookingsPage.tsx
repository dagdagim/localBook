import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, CreditCard, ExternalLink, RotateCcw, Star, XCircle } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiClientError, apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/FormControls';
import { EmptyState, Skeleton } from '../../components/ui/Feedback';
import { Modal } from '../../components/ui/Modal';

interface BookingItem {
  id: string;
  referenceCode: string;
  businessId: string;
  serviceId: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  guestCount: number;
  totalAmountCents: number;
  currency: string;
  status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  paymentStatus: 'UNPAID' | 'PENDING' | 'PAID' | 'REFUNDED' | 'PARTIALLY_REFUNDED' | 'FAILED';
  customerNotes?: string | null;
  business: {
    id: string;
    name: string;
    nameAm?: string | null;
    slug: string;
    city: string;
    neighborhood: string;
    cancellationPolicyHours: number;
    photos: Array<{ url: string }>;
  };
  service: { id: string; name: string; nameAm?: string | null; durationMinutes: number };
  payment?: { receiptUrl?: string | null } | null;
  review?: { id: string; rating: number; title: string } | null;
}

const STATUS_TONE: Record<BookingItem['status'], 'ochre' | 'sage' | 'neutral' | 'crimson'> = {
  PENDING: 'ochre',
  CONFIRMED: 'sage',
  COMPLETED: 'neutral',
  CANCELLED: 'crimson',
};

export function CustomerBookingsPage() {
  const { t, pickLocalized } = useI18n();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  // Cancel modal
  const [cancelTarget, setCancelTarget] = useState<BookingItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  // Reschedule modal
  const [rescheduleTarget, setRescheduleTarget] = useState<BookingItem | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newSlots, setNewSlots] = useState<Array<{ startTime: string; available: boolean }>>([]);
  const [newTime, setNewTime] = useState('');

  // Review modal
  const [reviewTarget, setReviewTarget] = useState<BookingItem | null>(null);
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');

  const loadBookings = useCallback(() => {
    setLoading(true);
    const query = statusFilter ? `?status=${statusFilter}` : '';
    apiRequest<BookingItem[]>(`/bookings/mine${query}`)
      .then((res) => setBookings(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [statusFilter]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    const checkoutState = searchParams.get('checkout');
    const sessionId = searchParams.get('session_id');
    if (!checkoutState) return;

    const clearCheckoutParams = () => {
      const next = new URLSearchParams(searchParams);
      next.delete('checkout');
      next.delete('bookingId');
      next.delete('session_id');
      setSearchParams(next, { replace: true });
    };

    if (checkoutState === 'cancelled') {
      toast({ tone: 'info', title: 'Stripe Checkout cancelled' });
      clearCheckoutParams();
      return;
    }

    if (checkoutState === 'success' && sessionId) {
      apiRequest('/payments/verify-session', {
        method: 'POST',
        body: { sessionId },
      })
        .then(() => {
          toast({ tone: 'success', title: 'Payment verified & booking confirmed' });
          loadBookings();
        })
        .catch((err) => {
          toast({
            tone: 'error',
            title: 'Payment verification pending',
            description: err instanceof ApiClientError ? err.message : undefined,
          });
        })
        .finally(clearCheckoutParams);
    }
  }, [searchParams, setSearchParams, loadBookings, toast]);

  useEffect(() => {
    if (!rescheduleTarget || !newDate) return;
    apiRequest<{ slots: Array<{ startTime: string; available: boolean }> }>(
      `/bookings/slots?businessId=${rescheduleTarget.businessId}&serviceId=${rescheduleTarget.serviceId}&date=${newDate}`,
    )
      .then((res) => setNewSlots(res.data.slots))
      .catch(() => setNewSlots([]));
  }, [rescheduleTarget, newDate]);

  const handlePayNow = async (bookingId: string) => {
    try {
      const res = await apiRequest<{ checkoutUrl: string | null }>('/payments/checkout', {
        method: 'POST',
        body: { bookingId },
      });
      if (res.data.checkoutUrl) {
        window.location.href = res.data.checkoutUrl;
      }
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Payment unavailable',
        description: err instanceof ApiClientError ? err.message : t.common.errorGeneric,
      });
    }
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setBusyAction(true);
    try {
      await apiRequest(`/bookings/${cancelTarget.id}/cancel`, {
        method: 'POST',
        body: { reason: cancelReason },
      });
      toast({ tone: 'success', title: 'Booking cancelled' });
      setCancelTarget(null);
      setCancelReason('');
      loadBookings();
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Cancellation failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !newDate || !newTime) return;
    setBusyAction(true);
    try {
      await apiRequest(`/bookings/${rescheduleTarget.id}/reschedule`, {
        method: 'POST',
        body: { bookingDate: newDate, startTime: newTime },
      });
      toast({ tone: 'success', title: 'Booking rescheduled' });
      setRescheduleTarget(null);
      loadBookings();
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Reschedule failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setBusyAction(true);
    try {
      await apiRequest('/reviews', {
        method: 'POST',
        body: {
          bookingId: reviewTarget.id,
          rating,
          title: reviewTitle,
          comment: reviewComment,
        },
      });
      toast({ tone: 'success', title: 'Verified review published' });
      setReviewTarget(null);
      setReviewTitle('');
      setReviewComment('');
      loadBookings();
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Unable to submit review',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-hairline pb-6">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-ink-primary">
            {t.nav.myBookings}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Manage reservations, Stripe payment receipts, reschedules, and verified reviews.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((s) => (
            <button
              key={s || 'all'}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                statusFilter === s
                  ? 'border-ink-primary bg-ink-primary text-white'
                  : 'border-border-hairline bg-elevated text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {s ? t.booking.status[s as BookingItem['status']] : 'All'}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 space-y-4">
        {loading ? (
          <>
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </>
        ) : bookings.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="No reservations yet"
            description="Discover handpicked dining rooms, wellness bathhouses, and cultural workshops."
            action={
              <Link to="/explore">
                <Button>{t.nav.explore}</Button>
              </Link>
            }
          />
        ) : (
          bookings.map((b) => (
            <div
              key={b.id}
              className="flex flex-col justify-between gap-5 rounded-card border border-border-hairline bg-elevated p-5 shadow-editorial sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-4">
                <img
                  src={b.business.photos?.[0]?.url || '/images/venues/dining-romantic.jpg'}
                  alt={b.business.name}
                  className="h-20 w-24 shrink-0 rounded-md object-cover"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-ink-muted">
                      {b.referenceCode}
                    </span>
                    <Badge tone={STATUS_TONE[b.status]}>{t.booking.status[b.status]}</Badge>
                    <Badge tone={b.paymentStatus === 'PAID' ? 'sage' : 'neutral'}>
                      {t.booking.paymentStatus[b.paymentStatus]}
                    </Badge>
                  </div>
                  <Link
                    to={`/businesses/${b.business.slug}`}
                    className="mt-1 block font-editorial text-xl font-medium text-ink-primary hover:text-accent"
                  >
                    {pickLocalized(b.business.name, b.business.nameAm)}
                  </Link>
                  <p className="text-xs text-ink-secondary">
                    {pickLocalized(b.service.name, b.service.nameAm)} · {b.bookingDate} at{' '}
                    <span className="tabular-nums font-medium">{b.startTime}</span> · {b.guestCount} guest(s)
                  </p>
                  <p className="mt-1 text-xs font-semibold text-ink-primary tabular-nums">
                    {b.totalAmountCents === 0 ? 'Free' : `$${(b.totalAmountCents / 100).toFixed(2)}`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                {b.status === 'PENDING' && b.paymentStatus !== 'PAID' && b.totalAmountCents > 0 && (
                  <Button size="sm" onClick={() => handlePayNow(b.id)}>
                    <CreditCard className="h-3.5 w-3.5" />
                    {t.booking.payNow}
                  </Button>
                )}
                {b.payment?.receiptUrl && (
                  <a href={b.payment.receiptUrl} target="_blank" rel="noreferrer">
                    <Button variant="outline" size="sm">
                      <ExternalLink className="h-3.5 w-3.5" />
                      Receipt
                    </Button>
                  </a>
                )}
                {(b.status === 'PENDING' || b.status === 'CONFIRMED') && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setRescheduleTarget(b);
                        setNewDate(b.bookingDate);
                        setNewTime('');
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {t.booking.rescheduleAction}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-crimson hover:bg-crimson-soft"
                      onClick={() => setCancelTarget(b)}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      {t.booking.cancelAction}
                    </Button>
                  </>
                )}
                {b.status === 'COMPLETED' && !b.review && (
                  <Button variant="secondary" size="sm" onClick={() => setReviewTarget(b)}>
                    <Star className="h-3.5 w-3.5" />
                    {t.booking.leaveReview}
                  </Button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Cancel Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={t.booking.cancelAction}
        subtitle={
          cancelTarget
            ? `Policy: Cancel at least ${cancelTarget.business.cancellationPolicyHours}h prior`
            : undefined
        }
      >
        <form onSubmit={handleConfirmCancel} className="space-y-4">
          <Textarea
            label="Reason for cancellation"
            required
            minLength={3}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Schedule change, travel delay..."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCancelTarget(null)}>
              {t.common.back}
            </Button>
            <Button type="submit" variant="danger" loading={busyAction}>
              Confirm Cancellation
            </Button>
          </div>
        </form>
      </Modal>

      {/* Reschedule Modal */}
      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title={t.booking.rescheduleAction}
        subtitle={rescheduleTarget?.business.name}
      >
        <form onSubmit={handleConfirmReschedule} className="space-y-4">
          <Input
            label="New date"
            type="date"
            required
            value={newDate}
            onChange={(e) => {
              setNewDate(e.target.value);
              setNewTime('');
            }}
          />
          <div>
            <span className="mb-2 block text-xs font-semibold text-ink-secondary">
              Available times
            </span>
            <div className="grid grid-cols-4 gap-2">
              {newSlots
                .filter((s) => s.available)
                .map((s) => (
                  <button
                    key={s.startTime}
                    type="button"
                    onClick={() => setNewTime(s.startTime)}
                    className={`rounded-md border py-2 text-xs font-medium tabular-nums ${
                      newTime === s.startTime
                        ? 'border-accent bg-accent text-white'
                        : 'border-border-hairline hover:border-ink-primary'
                    }`}
                  >
                    {s.startTime}
                  </button>
                ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setRescheduleTarget(null)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={!newTime} loading={busyAction}>
              Confirm New Time
            </Button>
          </div>
        </form>
      </Modal>

      {/* Verified Review Modal */}
      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={t.booking.leaveReview}
        subtitle={reviewTarget?.business.name}
      >
        <form onSubmit={handleSubmitReview} className="space-y-4">
          <div>
            <span className="mb-2 block text-xs font-semibold text-ink-secondary">Rating</span>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className={`flex h-9 w-9 items-center justify-center rounded-md border ${
                    n <= rating
                      ? 'border-ochre-star bg-ochre-soft text-ochre-star'
                      : 'border-border-hairline text-ink-muted'
                  }`}
                >
                  <Star className={`h-4 w-4 ${n <= rating ? 'fill-current' : ''}`} />
                </button>
              ))}
            </div>
          </div>
          <Input
            label="Headline"
            required
            minLength={3}
            value={reviewTitle}
            onChange={(e) => setReviewTitle(e.target.value)}
            placeholder="Memorable hospitality and warm atmosphere"
          />
          <Textarea
            label="Your review"
            required
            minLength={10}
            rows={4}
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setReviewTarget(null)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" loading={busyAction}>
              Publish Verified Review
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
