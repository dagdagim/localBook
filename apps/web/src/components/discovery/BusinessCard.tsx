import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, MapPin } from 'lucide-react';
import { clsx } from 'clsx';
import { useI18n } from '../../contexts/I18nContext';
import { Badge } from '../ui/Badge';
import { RatingStars } from '../ui/Feedback';

export interface BusinessSummary {
  id: string;
  slug: string;
  name: string;
  nameAm?: string | null;
  tagline: string;
  taglineAm?: string | null;
  city: string;
  neighborhood: string;
  priceTier: string;
  currency: string;
  averageRating: number;
  reviewCount: number;
  latitude: number;
  longitude: number;
  distanceKm?: number | null;
  category?: { name: string; nameAm?: string | null; slug: string };
  photos?: Array<{ id?: string; url: string; caption?: string | null; isCover?: boolean }>;
  services?: Array<{ id: string; name: string; priceCents: number; durationMinutes: number }>;
}

const PRICE_TIER_SYMBOL: Record<string, string> = {
  BUDGET: '$',
  MODERATE: '$$',
  UPSCALE: '$$$',
  LUXURY: '$$$$',
};

export function BusinessCard({
  business,
  variant = 'card',
  isFavorited = false,
  onToggleFavorite,
}: {
  business: BusinessSummary;
  variant?: 'spotlight' | 'card' | 'compact';
  isFavorited?: boolean;
  onToggleFavorite?: (businessId: string) => void;
}) {
  const { pickLocalized, t } = useI18n();
  const title = pickLocalized(business.name, business.nameAm);
  const tagline = pickLocalized(business.tagline, business.taglineAm);
  const categoryLabel = business.category
    ? pickLocalized(business.category.name, business.category.nameAm)
    : '';
  const coverUrl =
    business.photos?.find((p) => p.isCover)?.url ??
    business.photos?.[0]?.url ??
    '/images/venues/dining-romantic.jpg';
  const minPrice = business.services?.[0]?.priceCents;

  if (variant === 'spotlight') {
    return (
      <article className="group grid overflow-hidden rounded-card border border-border-hairline bg-elevated transition-shadow hover:shadow-editorial md:grid-cols-12">
        <Link to={`/businesses/${business.slug}`} className="relative md:col-span-7">
          <img
            src={coverUrl}
            alt={title}
            className="h-72 w-full object-cover transition-transform duration-500 group-hover:scale-[1.02] md:h-full md:min-h-[360px]"
          />
        </Link>
        <div className="flex flex-col justify-between p-6 md:col-span-5 md:p-8">
          <div>
            <div className="flex items-center justify-between gap-2">
              <Badge tone="accent">{categoryLabel}</Badge>
              <RatingStars rating={business.averageRating} count={business.reviewCount} />
            </div>
            <Link to={`/businesses/${business.slug}`}>
              <h3 className="mt-4 font-editorial text-2xl font-medium leading-snug text-ink-primary transition-colors group-hover:text-accent sm:text-3xl">
                {title}
              </h3>
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{tagline}</p>
          </div>
          <div className="mt-6 flex items-center justify-between border-t border-border-hairline pt-4">
            <div className="flex items-center gap-1.5 text-xs text-ink-muted">
              <MapPin className="h-3.5 w-3.5" />
              <span>
                {business.neighborhood}, {business.city}
              </span>
            </div>
            <div className="text-right tabular-nums">
              {minPrice !== undefined && (
                <span className="text-sm font-semibold text-ink-primary">
                  {t.home.fromPrice} ${(minPrice / 100).toFixed(0)}
                </span>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  }

  if (variant === 'compact') {
    return (
      <article className="group flex flex-col gap-4 rounded-card border border-border-hairline bg-elevated p-3 transition-shadow hover:shadow-editorial sm:flex-row sm:items-center">
        <Link to={`/businesses/${business.slug}`} className="shrink-0 overflow-hidden rounded-md">
          <img
            src={coverUrl}
            alt={title}
            className="h-32 w-full object-cover transition-transform duration-300 group-hover:scale-105 sm:h-24 sm:w-32"
          />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <span>{categoryLabel}</span>
            <span>·</span>
            <span>
              {business.neighborhood}, {business.city}
            </span>
          </div>
          <Link to={`/businesses/${business.slug}`}>
            <h4 className="mt-0.5 truncate font-editorial text-lg font-medium text-ink-primary group-hover:text-accent">
              {title}
            </h4>
          </Link>
          <p className="mt-1 line-clamp-1 text-xs text-ink-secondary">{tagline}</p>
        </div>
        <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end">
          <RatingStars rating={business.averageRating} count={business.reviewCount} />
          {minPrice !== undefined && (
            <span className="text-sm font-semibold text-ink-primary tabular-nums">
              {t.home.fromPrice} ${(minPrice / 100).toFixed(0)}
            </span>
          )}
        </div>
      </article>
    );
  }

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-card border border-border-hairline bg-elevated transition-shadow hover:shadow-editorial">
      <div className="relative overflow-hidden">
        <Link to={`/businesses/${business.slug}`}>
          <img
            src={coverUrl}
            alt={title}
            className="h-52 w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </Link>
        {onToggleFavorite && (
          <button
            type="button"
            onClick={() => onToggleFavorite(business.id)}
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-elevated/90 text-ink-primary shadow-sm transition hover:bg-elevated"
            aria-label={isFavorited ? 'Remove from favorites' : 'Save to favorites'}
          >
            <Heart
              className={clsx(
                'h-4 w-4',
                isFavorited ? 'fill-accent text-accent' : 'text-ink-primary',
              )}
            />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              {categoryLabel}
            </span>
            <RatingStars rating={business.averageRating} count={business.reviewCount} />
          </div>

          <Link to={`/businesses/${business.slug}`}>
            <h3 className="mt-1.5 font-editorial text-xl font-medium leading-snug text-ink-primary transition-colors group-hover:text-accent">
              {title}
            </h3>
          </Link>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-secondary">{tagline}</p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-border-hairline pt-3 text-xs">
          <div className="flex items-center gap-1 text-ink-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {business.neighborhood}, {business.city}
              {business.distanceKm !== null && business.distanceKm !== undefined
                ? ` · ${business.distanceKm} km`
                : ''}
            </span>
          </div>
          <span className="shrink-0 font-semibold text-ink-primary tabular-nums">
            {minPrice !== undefined
              ? `${t.home.fromPrice} $${(minPrice / 100).toFixed(0)}`
              : PRICE_TIER_SYMBOL[business.priceTier] ?? '$$'}
          </span>
        </div>
      </div>
    </article>
  );
}
