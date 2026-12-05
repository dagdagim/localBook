import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { apiRequest } from '../../services/api';
import { BusinessCard, type BusinessSummary } from '../../components/discovery/BusinessCard';
import { Button } from '../../components/ui/Button';
import { CardSkeleton, EmptyState } from '../../components/ui/Feedback';

export function CustomerFavoritesPage() {
  const { t } = useI18n();
  const [items, setItems] = useState<BusinessSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<BusinessSummary[]>('/users/favorites')
      .then((res) => setItems(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleToggle = async (businessId: string) => {
    await apiRequest(`/users/favorites/${businessId}`, { method: 'POST' });
    setItems((prev) => prev.filter((b) => b.id !== businessId));
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-border-hairline pb-6">
        <h1 className="font-editorial text-3xl font-medium text-ink-primary">{t.nav.favorites}</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Venues and experiences you have bookmarked for upcoming outings.
        </p>
      </div>

      <div className="mt-8">
        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Heart}
            title="No saved venues yet"
            description="Tap the heart icon on any restaurant, spa, or studio to keep a personal shortlist."
            action={
              <Link to="/explore">
                <Button>{t.nav.explore}</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((b) => (
              <BusinessCard
                key={b.id}
                business={b}
                isFavorited
                onToggleFavorite={handleToggle}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
