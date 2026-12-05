import React, { useEffect, useState } from 'react';
import { MessageSquareText, Send } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { apiRequest } from '../../services/api';
import { Button } from '../../components/ui/Button';
import { EmptyState, RatingStars } from '../../components/ui/Feedback';

interface OwnerReviewRow {
  id: string;
  rating: number;
  title: string;
  comment: string;
  ownerReply?: string | null;
  createdAt: string;
  customer: { name: string };
  business: { name: string };
  booking: { referenceCode: string };
}

export function OwnerReviewsPage() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [reviews, setReviews] = useState<OwnerReviewRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const load = () => {
    apiRequest<OwnerReviewRow[]>('/reviews/owner')
      .then((res) => setReviews(res.data))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleReply = async (reviewId: string) => {
    const text = drafts[reviewId]?.trim();
    if (!text) return;
    await apiRequest(`/reviews/${reviewId}/reply`, {
      method: 'POST',
      body: { ownerReply: text },
    });
    toast({ tone: 'success', title: 'Response published' });
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl font-medium text-ink-primary">{t.owner.reviews}</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Respond directly to verified customer feedback across your venues.
        </p>
      </div>

      {reviews.length === 0 ? (
        <EmptyState
          icon={MessageSquareText}
          title="No reviews yet"
          description="Verified guest reviews appear here after bookings are completed."
        />
      ) : (
        <div className="space-y-4">
          {reviews.map((r) => (
            <div
              key={r.id}
              className="rounded-card border border-border-hairline bg-elevated p-5 shadow-editorial"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-accent">{r.business.name}</span>
                  <p className="text-xs text-ink-muted">
                    {r.customer.name} · Ref {r.booking.referenceCode}
                  </p>
                </div>
                <RatingStars rating={r.rating} size="md" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-ink-primary">{r.title}</h3>
              <p className="mt-1 text-sm text-ink-secondary">{r.comment}</p>

              {r.ownerReply ? (
                <div className="mt-4 rounded-md border-l-2 border-accent bg-surface p-3 text-xs">
                  <span className="font-semibold text-ink-primary">Your Response:</span>
                  <p className="mt-1 text-ink-secondary">{r.ownerReply}</p>
                </div>
              ) : (
                <div className="mt-4 flex gap-2">
                  <input
                    type="text"
                    value={drafts[r.id] || ''}
                    onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                    placeholder="Write a public response..."
                    className="flex-1 rounded-md border border-border-hairline bg-canvas px-3 py-2 text-xs focus:border-accent focus:outline-none"
                  />
                  <Button size="sm" onClick={() => handleReply(r.id)}>
                    <Send className="h-3.5 w-3.5" />
                    Reply
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
