import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Compass,
  MapPin,
  ShieldCheck,
  Sparkles,
  Utensils,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { apiRequest } from '../../services/api';
import { BusinessCard, type BusinessSummary } from '../../components/discovery/BusinessCard';
import { SearchBar } from '../../components/discovery/SearchBar';
import { Button } from '../../components/ui/Button';
import { CardSkeleton } from '../../components/ui/Feedback';

interface HighlightsResponse {
  featured: BusinessSummary[];
  recommended: BusinessSummary[];
  categories: Array<{
    id: string;
    name: string;
    nameAm: string;
    slug: string;
    description?: string | null;
    descriptionAm?: string | null;
    icon: string;
    _count: { businesses: number };
  }>;
  trendingDestinations: Array<{
    city: string;
    country: string;
    neighborhoods: string[];
    count: number;
    imageUrl: string;
  }>;
}

const CATEGORY_ICON_MAP: Record<string, LucideIcon> = {
  Utensils,
  Sparkles,
  Compass,
  Building2,
};

export function HomePage() {
  const { t, pickLocalized } = useI18n();
  const { user } = useAuth();
  const [highlights, setHighlights] = useState<HighlightsResponse | null>(null);
  const [recentlyViewed, setRecentlyViewed] = useState<BusinessSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<HighlightsResponse>('/businesses/highlights')
      .then((res) => setHighlights(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (user) {
      apiRequest<BusinessSummary[]>('/users/recently-viewed')
        .then((res) => setRecentlyViewed(res.data))
        .catch(() => {});
      return;
    }
    try {
      const raw = localStorage.getItem('localbook_recent');
      if (raw) {
        setRecentlyViewed(JSON.parse(raw) as BusinessSummary[]);
      }
    } catch {
      // Ignore invalid local storage
    }
  }, [user]);

  const leadSpotlight = highlights?.featured[0];
  const secondarySpotlights = highlights?.featured.slice(1, 3) ?? [];

  return (
    <div>
      {/* Editorial Hero */}
      <section className="border-b border-border-hairline bg-canvas">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
                {t.hero.eyebrow}
              </p>
              <h1 className="mt-4 font-editorial text-4xl font-normal leading-[1.08] tracking-tight text-ink-primary sm:text-5xl lg:text-6xl">
                {t.hero.title}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
                {t.hero.subtitle}
              </p>

              <div className="mt-8">
                <SearchBar categories={highlights?.categories} />
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                <Link
                  to="/ask"
                  className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft px-3 py-1.5 font-semibold text-accent transition-colors hover:bg-accent hover:text-white"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {t.hero.askAiCta}: “Romantic dinner under $100”
                </Link>
                <span>·</span>
                <Link to="/explore?city=Addis%20Ababa" className="hover:text-ink-primary">
                  Addis Ababa
                </Link>
                <span>·</span>
                <Link to="/explore?city=London" className="hover:text-ink-primary">
                  London
                </Link>
                <span>·</span>
                <Link to="/explore?city=New%20York" className="hover:text-ink-primary">
                  New York
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative overflow-hidden rounded-card border border-border-hairline bg-elevated shadow-editorial">
                <img
                  src="/images/venues/dining-romantic.jpg"
                  alt="Candlelit dining room featured on LocalBook"
                  className="h-[360px] w-full object-cover sm:h-[430px]"
                />
                <div className="border-t border-border-hairline bg-elevated px-5 py-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink-primary">
                      Saffron & Stone Bistro · Bole
                    </span>
                    <span className="text-ink-muted tabular-nums">★ 5.0 · Instant Slot</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Popular Categories Index Strip */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between border-b border-border-hairline pb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              {t.home.categoriesEyebrow}
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-medium text-ink-primary sm:text-3xl">
              {t.home.categoriesTitle}
            </h2>
          </div>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
          >
            {t.home.viewAll}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(highlights?.categories ?? []).map((cat) => {
            const Icon = CATEGORY_ICON_MAP[cat.icon] ?? Compass;
            return (
              <Link
                key={cat.id}
                to={`/explore?category=${cat.slug}`}
                className="group flex flex-col justify-between rounded-card border border-border-hairline bg-elevated p-5 transition-all hover:border-ink-primary/40 hover:shadow-editorial"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-md bg-surface text-ink-primary transition-colors group-hover:bg-accent-soft group-hover:text-accent">
                    <Icon className="h-5 w-5" strokeWidth={1.75} />
                  </span>
                  <span className="text-xs font-medium text-ink-muted tabular-nums">
                    {cat._count.businesses} places
                  </span>
                </div>
                <div className="mt-5">
                  <h3 className="font-editorial text-xl font-medium text-ink-primary">
                    {pickLocalized(cat.name, cat.nameAm)}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                    {pickLocalized(cat.description || '', cat.descriptionAm)}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Editorial Spotlight (Asymmetric 1 + 2 Layout) */}
      <section className="border-y border-border-hairline bg-surface/60 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
                {t.home.featuredEyebrow}
              </p>
              <h2 className="mt-1 font-editorial text-3xl font-medium text-ink-primary">
                {t.home.featuredTitle}
              </h2>
              <p className="mt-1 text-sm text-ink-secondary">{t.home.featuredSubtitle}</p>
            </div>
            <Link
              to="/explore?featured=true"
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
            >
              {t.home.viewAll}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
              <CardSkeleton />
              <CardSkeleton />
            </div>
          ) : (
            <div className="mt-8 space-y-6">
              {leadSpotlight && <BusinessCard business={leadSpotlight} variant="spotlight" />}
              {secondarySpotlights.length > 0 && (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {secondarySpotlights.map((b) => (
                    <BusinessCard key={b.id} business={b} variant="card" />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Trending Destinations */}
      {highlights && highlights.trendingDestinations.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              {t.home.destinationsEyebrow}
            </p>
            <h2 className="mt-1 font-editorial text-3xl font-medium text-ink-primary">
              {t.home.destinationsTitle}
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {highlights.trendingDestinations.map((dest) => (
              <Link
                key={dest.city}
                to={`/explore?city=${encodeURIComponent(dest.city)}`}
                className="group relative overflow-hidden rounded-card border border-border-hairline bg-elevated"
              >
                <div className="relative h-64 overflow-hidden">
                  <img
                    src={dest.imageUrl || '/images/venues/creative-loft.jpg'}
                    alt={dest.city}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink-primary/80 via-ink-primary/25 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 text-white">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-white/80">
                      {dest.country}
                    </span>
                    <div className="mt-0.5 flex items-baseline justify-between">
                      <h3 className="font-editorial text-2xl font-medium">{dest.city}</h3>
                      <span className="text-xs font-medium text-white/90 tabular-nums">
                        {dest.count} venues
                      </span>
                    </div>
                    <p className="mt-1.5 flex items-center gap-1 truncate text-xs text-white/80">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {dest.neighborhoods.slice(0, 4).join(' · ')}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Recommended Experiences (Compact Horizontal List Rows) */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between border-b border-border-hairline pb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              {t.home.experiencesEyebrow}
            </p>
            <h2 className="mt-1 font-editorial text-3xl font-medium text-ink-primary">
              {t.home.experiencesTitle}
            </h2>
          </div>
          <Link
            to="/explore?sort=most_booked"
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
          >
            {t.home.viewAll}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {(highlights?.recommended ?? []).map((b) => (
            <BusinessCard key={b.id} business={b} variant="compact" />
          ))}
        </div>
      </section>

      {/* Editorial Promotional Split for Business Owners */}
      <section className="bg-ink-primary text-canvas">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
                {t.home.ownerPromoEyebrow}
              </p>
              <h2 className="mt-3 font-editorial text-3xl font-normal leading-tight sm:text-4xl">
                {t.home.ownerPromoTitle}
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-canvas/75 sm:text-base">
                {t.home.ownerPromoBody}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link to="/pricing">
                  <Button variant="primary" size="lg">
                    {t.home.ownerPromoCta}
                  </Button>
                </Link>
                <Link to="/register?role=BUSINESS_OWNER">
                  <Button
                    variant="outline"
                    size="lg"
                    className="border-canvas/30 bg-transparent text-canvas hover:bg-canvas/10"
                  >
                    {t.home.ownerPromoSecondary}
                  </Button>
                </Link>
              </div>
              <div className="mt-7 flex items-center gap-2 text-xs text-canvas/70">
                <ShieldCheck className="h-4 w-4 text-accent" />
                Stripe Checkout · Advisory-locked anti-double-booking · English & Amharic
              </div>
            </div>
            <div className="lg:col-span-6">
              <img
                src="/images/venues/creative-loft.jpg"
                alt="Independent studio workspace on LocalBook"
                className="h-80 w-full rounded-card object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Recently Viewed Strip */}
      {recentlyViewed.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="font-editorial text-2xl font-medium text-ink-primary">
            {t.home.recentlyViewedTitle}
          </h2>
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {recentlyViewed.slice(0, 4).map((b) => (
              <BusinessCard key={b.id} business={b} variant="card" />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
