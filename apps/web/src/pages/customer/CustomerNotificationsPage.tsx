import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState, Skeleton } from '../../components/ui/Feedback';

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  titleAm: string;
  body: string;
  bodyAm: string;
  linkUrl?: string | null;
  isRead: boolean;
  createdAt: string;
}

export function CustomerNotificationsPage() {
  const { t, pickLocalized } = useI18n();
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiRequest<{ items: NotificationRow[]; unreadCount: number }>('/notifications?limit=40')
      .then((res) => {
        setItems(res.data.items);
        setUnreadCount(res.data.unreadCount);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: string) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'POST' });
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-hairline pb-6">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-ink-primary">
            {t.nav.notifications}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Booking confirmations, reminders, cancellations, and payment updates.
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={markAllRead}>
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all as read ({unreadCount})
          </Button>
        )}
      </div>

      <div className="mt-6 space-y-3">
        {loading ? (
          <>
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="All caught up"
            description="Booking alerts, reminders, and payment updates will appear here."
          />
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`flex flex-col justify-between gap-3 rounded-card border p-4 sm:flex-row sm:items-center ${
                n.isRead
                  ? 'border-border-hairline bg-elevated'
                  : 'border-accent/30 bg-accent-soft/40'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  {!n.isRead && <Badge tone="accent">New</Badge>}
                  <span className="text-[11px] text-ink-muted">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
                <h3 className="mt-1 text-sm font-semibold text-ink-primary">
                  {pickLocalized(n.title, n.titleAm)}
                </h3>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  {pickLocalized(n.body, n.bodyAm)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {n.linkUrl && (
                  <Link to={n.linkUrl}>
                    <Button variant="outline" size="sm">
                      View
                    </Button>
                  </Link>
                )}
                {!n.isRead && (
                  <Button variant="ghost" size="sm" onClick={() => markRead(n.id)}>
                    Mark read
                  </Button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
