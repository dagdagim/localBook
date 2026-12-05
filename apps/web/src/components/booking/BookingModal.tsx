import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock, CreditCard, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { clsx } from 'clsx';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiClientError, apiRequest } from '../../services/api';
import { Button } from '../ui/Button';
import { Textarea } from '../ui/FormControls';
import { Modal } from '../ui/Modal';

interface ServiceOption {
  id: string;
  name: string;
  nameAm?: string | null;
  durationMinutes: number;
  priceCents: number;
  currency: string;
  capacity: number;
}

interface SlotItem {
  startTime: string;
  endTime: string;
  remainingCapacity: number;
  available: boolean;
}

function formatYmd(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate(),
  ).padStart(2, '0')}`;
}

export function BookingModal({
  open,
  onClose,
  businessId,
  businessName,
  service,
}: {
  open: boolean;
  onClose: () => void;
  businessId: string;
  businessName: string;
  service: ServiceOption | null;
}) {
  const { user } = useAuth();
  const { t, pickLocalized } = useI18n();
  const { toast } = useToast();

  const todayStr = useMemo(() => formatYmd(new Date()), []);
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  });
  const [selectedDate, setSelectedDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    return formatYmd(tomorrow);
  });
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [isClosed, setIsClosed] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedTime, setSelectedTime] = useState('');
  const [guestCount, setGuestCount] = useState(2);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdBooking, setCreatedBooking] = useState<{
    id: string;
    referenceCode: string;
    status: string;
    totalAmountCents: number;
  } | null>(null);
  const [stripeError, setStripeError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !service) return;
    setCreatedBooking(null);
    setStripeError(null);
    setSelectedTime('');
  }, [open, service]);

  useEffect(() => {
    if (!open || !service || !selectedDate) return;
    let active = true;
    setLoadingSlots(true);
    setSelectedTime('');
    apiRequest<{ isClosed: boolean; slots: SlotItem[] }>(
      `/bookings/slots?businessId=${encodeURIComponent(businessId)}&serviceId=${encodeURIComponent(
        service.id,
      )}&date=${encodeURIComponent(selectedDate)}`,
    )
      .then((res) => {
        if (!active) return;
        setIsClosed(res.data.isClosed);
        setSlots(res.data.slots);
      })
      .catch(() => {
        if (active) setSlots([]);
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [open, businessId, service, selectedDate]);

  const calendarDays = useMemo(() => {
    const year = viewMonth.getUTCFullYear();
    const month = viewMonth.getUTCMonth();
    const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const cells: Array<{ dateStr: string; day: number } | null> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        dateStr: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      });
    }
    return cells;
  }, [viewMonth]);

  if (!service) return null;

  const serviceTitle = pickLocalized(service.name, service.nameAm);

  const handleConfirm = async () => {
    if (!selectedTime) return;
    setSubmitting(true);
    setStripeError(null);

    try {
      const bookingRes = await apiRequest<{
        id: string;
        referenceCode: string;
        status: string;
        totalAmountCents: number;
      }>('/bookings', {
        method: 'POST',
        body: {
          businessId,
          serviceId: service.id,
          bookingDate: selectedDate,
          startTime: selectedTime,
          guestCount,
          customerNotes: notes.trim() || undefined,
          payNow: service.priceCents > 0,
        },
      });

      const booking = bookingRes.data;
      setCreatedBooking(booking);

      if (booking.totalAmountCents > 0) {
        try {
          const checkoutRes = await apiRequest<{ checkoutUrl: string | null }>('/payments/checkout', {
            method: 'POST',
            body: { bookingId: booking.id },
          });
          if (checkoutRes.data.checkoutUrl) {
            window.location.href = checkoutRes.data.checkoutUrl;
            return;
          }
        } catch (payErr) {
          if (payErr instanceof ApiClientError) {
            setStripeError(payErr.message);
          } else {
            setStripeError('Unable to initiate Stripe Checkout.');
          }
        }
      } else {
        toast({
          tone: 'success',
          title: t.booking.bookingCreated,
          description: `${t.booking.referenceNumber}: ${booking.referenceCode}`,
        });
      }
    } catch (err) {
      toast({
        tone: 'error',
        title: t.common.errorGeneric,
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.booking.modalTitle}
      subtitle={`${businessName} · ${serviceTitle}`}
      maxWidthClass="max-w-2xl"
    >
      {!user ? (
        <div className="space-y-4 py-4 text-center">
          <p className="text-sm text-ink-secondary">
            Please sign in or create a LocalBook account to reserve this slot and receive confirmation details.
          </p>
          <div className="flex justify-center gap-3">
            <Link to={`/login?redirect=${encodeURIComponent(window.location.pathname)}`}>
              <Button variant="primary">{t.nav.signIn}</Button>
            </Link>
            <Link to="/register">
              <Button variant="outline">{t.nav.getStarted}</Button>
            </Link>
          </div>
        </div>
      ) : createdBooking ? (
        <div className="space-y-4 py-2">
          <div className="flex items-start gap-3 rounded-card border border-sage/30 bg-sage-soft p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-sage" />
            <div>
              <h4 className="font-semibold text-ink-primary">{t.booking.bookingCreated}</h4>
              <p className="mt-1 text-sm text-ink-secondary">
                {t.booking.referenceNumber}:{' '}
                <strong className="font-mono text-ink-primary">{createdBooking.referenceCode}</strong>
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {selectedDate} at {selectedTime} · {guestCount} guest(s)
              </p>
            </div>
          </div>

          {stripeError && (
            <div className="rounded-md border border-ochre/30 bg-ochre-soft p-3.5 text-xs leading-relaxed text-ink-secondary">
              <strong className="block font-semibold text-ochre">Payment Pending Setup</strong>
              {stripeError} Your reservation slot is held as <strong>Pending</strong> in your bookings history.
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Link to="/account/bookings" onClick={onClose}>
              <Button variant="primary">{t.nav.myBookings}</Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Interactive Calendar */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                <CalendarDays className="h-3.5 w-3.5" />
                {t.booking.chooseDate}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setViewMonth(
                      (m) => new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() - 1, 1)),
                    )
                  }
                  className="rounded border border-border-hairline p-1 hover:bg-surface"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="min-w-[120px] text-center text-sm font-medium text-ink-primary">
                  {viewMonth.toLocaleString('en-US', {
                    month: 'long',
                    year: 'numeric',
                    timeZone: 'UTC',
                  })}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setViewMonth(
                      (m) => new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1)),
                    )
                  }
                  className="rounded border border-border-hairline p-1 hover:bg-surface"
                  aria-label="Next month"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-ink-muted">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
              {calendarDays.map((cell, idx) => {
                if (!cell) return <div key={`empty-${idx}`} />;
                const isPast = cell.dateStr < todayStr;
                const isSelected = cell.dateStr === selectedDate;
                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    disabled={isPast}
                    onClick={() => setSelectedDate(cell.dateStr)}
                    className={clsx(
                      'h-9 rounded-md text-xs font-medium tabular-nums transition-colors',
                      isPast && 'cursor-not-allowed text-ink-muted/40',
                      !isPast && !isSelected && 'hover:bg-surface text-ink-primary',
                      isSelected && 'bg-ink-primary text-white',
                    )}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Time Slots */}
          <div>
            <span className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              <Clock className="h-3.5 w-3.5" />
              {t.booking.chooseTime} ({selectedDate})
            </span>

            {loadingSlots ? (
              <div className="grid grid-cols-4 gap-2">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-9 animate-pulse rounded-md bg-surface" />
                ))}
              </div>
            ) : isClosed ? (
              <p className="rounded-md bg-surface p-3 text-xs text-ink-secondary">
                {t.booking.closedOnDate}
              </p>
            ) : slots.filter((s) => s.available).length === 0 ? (
              <p className="rounded-md bg-surface p-3 text-xs text-ink-secondary">
                {t.booking.noSlots}
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {slots.map((slot) => (
                  <button
                    key={slot.startTime}
                    type="button"
                    disabled={!slot.available}
                    onClick={() => setSelectedTime(slot.startTime)}
                    className={clsx(
                      'rounded-md border px-2.5 py-2 text-xs font-medium tabular-nums transition-colors',
                      !slot.available &&
                        'cursor-not-allowed border-border-hairline bg-surface text-ink-muted/50 line-through',
                      slot.available &&
                        selectedTime !== slot.startTime &&
                        'border-border-hairline bg-elevated text-ink-primary hover:border-ink-primary',
                      selectedTime === slot.startTime &&
                        'border-accent bg-accent text-white',
                    )}
                  >
                    {slot.startTime}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Guests + Notes */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                <Users className="h-3.5 w-3.5" />
                {t.booking.guests}
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={guestCount}
                onChange={(e) => setGuestCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                className="w-full rounded-md border border-border-hairline bg-elevated px-3 py-2 text-sm tabular-nums focus:border-accent focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <Textarea
                label={t.booking.notesLabel}
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t.booking.notesPlaceholder}
              />
            </div>
          </div>

          {/* Summary Footer */}
          <div className="flex flex-col items-stretch justify-between gap-4 border-t border-border-hairline pt-4 sm:flex-row sm:items-center">
            <div>
              <span className="text-xs text-ink-muted">{t.booking.summaryTotal}</span>
              <p className="text-xl font-semibold text-ink-primary tabular-nums">
                {service.priceCents === 0 ? 'Free' : `$${(service.priceCents / 100).toFixed(2)}`}
                <span className="ml-1.5 text-xs font-normal text-ink-muted">
                  ({service.durationMinutes} {t.business.duration})
                </span>
              </p>
            </div>
            <Button
              type="button"
              disabled={!selectedTime}
              loading={submitting}
              onClick={handleConfirm}
              size="lg"
            >
              <CreditCard className="h-4 w-4" />
              {service.priceCents === 0 ? t.booking.confirmFree : t.booking.confirmAndPay}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
