import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Compass, LocateFixed, Map as MapIcon, SlidersHorizontal, X } from 'lucide-react';
import type { PaginationMeta } from '@localbook/shared';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { apiRequest } from '../../services/api';
import { BusinessCard, type BusinessSummary } from '../../components/discovery/BusinessCard';
import { InteractiveMap } from '../../components/discovery/InteractiveMap';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/FormControls';
import { CardSkeleton, EmptyState } from '../../components/ui/Feedback';

interface CategoryItem {
  id: string;
  name: string;
  nameAm: string;
  slug: string;
  children?: Array<{ id: string; name: string; nameAm: string; slug: string }>;
}

export function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { t, pickLocalized } = useI18n();
  const { user } = useAuth();
  const { toast } = useToast();

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [businesses, setBusinesses] = useState<BusinessSummary[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [showMap, setShowMap] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const q = searchParams.get('q') || '';
  const category = searchParams.get('category') || '';
  const subcategory = searchParams.get('subcategory') || '';
  const city = searchParams.get('city') || '';
  const priceTier = searchParams.get('priceTier') || '';
  const minRating = searchParams.get('minRating') || '';
  const availableOn = searchParams.get('availableOn') || '';
  const sort = searchParams.get('sort') || 'recommended';
  const lat = searchParams.get('lat') || '';
  const lng = searchParams.get('lng') || '';
  const radiusKm = searchParams.get('radiusKm') || '';
  const page = Number(searchParams.get('page') || 1);

  const updateFilter = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (val) next.set(key, val);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    if (key === 'category') next.delete('subcategory');
    setSearchParams(next);
  };

  const resetFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  useEffect(() => {
    apiRequest<CategoryItem[]>('/categories')
      .then((res) => setCategories(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) {
      setFavoriteIds(new Set());
      return;
    }
    apiRequest<BusinessSummary[]>('/users/favorites')
      .then((res) => setFavoriteIds(new Set(res.data.map((b) => b.id))))
      .catch(() => {});
  }, [user]);

  const fetchBusinesses = useCallback(() => {
    setLoading(true);
    const query = searchParams.toString();
    apiRequest<BusinessSummary[]>(`/businesses${query ? `?${query}` : ''}`)
      .then((res) => {
        setBusinesses(res.data);
        setMeta(res.meta ?? null);
      })
      .catch(() => setBusinesses([]))
      .finally(() => setLoading(false));
  }, [searchParams]);

  useEffect(() => {
    fetchBusinesses();
  }, [fetchBusinesses]);

  const handleToggleFavorite = async (businessId: string) => {
    if (!user) {
      toast({ tone: 'info', title: 'Sign in to save favorite venues' });
      return;
    }
    const res = await apiRequest<{ favorited: boolean }>(`/users/favorites/${businessId}`, {
      method: 'POST',
    });
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (res.data.favorited) next.add(businessId);
      else next.delete(businessId);
      return next;
    });
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      toast({ tone: 'error', title: 'Geolocation not supported by your browser' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = new URLSearchParams(searchParams);
        next.set('lat', pos.coords.latitude.toFixed(5));
        next.set('lng', pos.coords.longitude.toFixed(5));
        if (!next.get('radiusKm')) next.set('radiusKm', '25');
        next.set('sort', 'distance');
        setSearchParams(next);
      },
      () => {
        toast({ tone: 'error', title: 'Location permission denied' });
      },
    );
  };

  const activeCategoryObj = categories.find((c) => c.slug === category);

  const filterPanel = (
    <div className="space-y-5 rounded-card border border-border-hairline bg-elevated p-5">
      <div className="flex items-center justify-between border-b border-border-hairline pb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-primary">
          {t.explore.filters}
        </span>
        <button
          type="button"
          onClick={resetFilters}
          className="text-xs font-medium text-accent hover:underline"
        >
          {t.explore.clearFilters}
        </button>
      </div>

      <Input
        label="Keyword"
        value={q}
        onChange={(e) => updateFilter('q', e.target.value)}
        placeholder={t.hero.searchPlaceholder}
      />

      <Select
        label={t.explore.category}
        value={category}
        onChange={(e) => updateFilter('category', e.target.value)}
      >
        <option value="">{t.hero.anyCategory}</option>
        {categories.map((c) => (
          <option key={c.id} value={c.slug}>
            {pickLocalized(c.name, c.nameAm)}
          </option>
        ))}
      </Select>

      {activeCategoryObj?.children && activeCategoryObj.children.length > 0 && (
        <Select
          label="Subcategory"
          value={subcategory}
          onChange={(e) => updateFilter('subcategory', e.target.value)}
        >
          <option value="">All subcategories</option>
          {activeCategoryObj.children.map((sub) => (
            <option key={sub.id} value={sub.slug}>
              {pickLocalized(sub.name, sub.nameAm)}
            </option>
          ))}
        </Select>
      )}

      <Select
        label={t.explore.city}
        value={city}
        onChange={(e) => updateFilter('city', e.target.value)}
      >
        <option value="">All cities</option>
        <option value="Addis Ababa">Addis Ababa</option>
        <option value="London">London</option>
        <option value="New York">New York</option>
      </Select>

      <div>
        <span className="mb-2 block text-xs font-semibold text-ink-secondary">
          {t.explore.priceTier}
        </span>
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { value: 'BUDGET', label: '$' },
            { value: 'MODERATE', label: '$$' },
            { value: 'UPSCALE', label: '$$$' },
            { value: 'LUXURY', label: '$$$$' },
          ].map((tier) => {
            const active = priceTier === tier.value;
            return (
              <button
                key={tier.value}
                type="button"
                onClick={() => updateFilter('priceTier', active ? '' : tier.value)}
                className={`rounded-md border py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-accent bg-accent text-white'
                    : 'border-border-hairline bg-surface text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {tier.label}
              </button>
            );
          })}
        </div>
      </div>

      <Select
        label={t.explore.minRating}
        value={minRating}
        onChange={(e) => updateFilter('minRating', e.target.value)}
      >
        <option value="">Any rating</option>
        <option value="4">4.0+ stars</option>
        <option value="4.5">4.5+ stars</option>
        <option value="4.8">4.8+ stars</option>
      </Select>

      <Input
        label={t.explore.availableOn}
        type="date"
        value={availableOn}
        onChange={(e) => updateFilter('availableOn', e.target.value)}
      />

      <div className="space-y-2 border-t border-border-hairline pt-3">
        <Button type="button" variant="outline" size="sm" onClick={handleUseLocation} className="w-full">
          <LocateFixed className="h-3.5 w-3.5" />
          {t.explore.useMyLocation}
        </Button>
        {lat && lng && (
          <Select
            label={t.explore.distanceRadius}
            value={radiusKm || '25'}
            onChange={(e) => updateFilter('radiusKm', e.target.value)}
          >
            <option value="5">5 km</option>
            <option value="15">15 km</option>
            <option value="25">25 km</option>
            <option value="50">50 km</option>
          </Select>
        )}
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Bar */}
      <div className="flex flex-col justify-between gap-4 border-b border-border-hairline pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-ink-primary sm:text-4xl">
            {t.explore.title}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">{t.explore.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {t.explore.filters}
          </Button>

          <select
            value={sort}
            onChange={(e) => updateFilter('sort', e.target.value)}
            aria-label={t.explore.sortBy}
            className="h-9 rounded-md border border-border-hairline bg-elevated px-3 text-xs font-medium text-ink-primary focus:border-accent focus:outline-none"
          >
            <option value="recommended">{t.explore.sortRecommended}</option>
            <option value="rating">{t.explore.sortRating}</option>
            <option value="most_booked">{t.explore.sortMostBooked}</option>
            <option value="price_asc">{t.explore.sortPriceAsc}</option>
            <option value="price_desc">{t.explore.sortPriceDesc}</option>
            {lat && lng && <option value="distance">{t.explore.sortDistance}</option>}
          </select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowMap((s) => !s)}
          >
            <MapIcon className="h-3.5 w-3.5" />
            {showMap ? t.explore.hideMap : t.explore.showMap}
          </Button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 lg:block">{filterPanel}</aside>

        <div className={showMap ? 'lg:col-span-5' : 'lg:col-span-9'}>
          <p className="mb-4 text-xs font-medium text-ink-muted tabular-nums">
            {meta ? `${meta.total} ${t.explore.resultsCount}` : ''}
          </p>

          {loading ? (
            <div className={`grid grid-cols-1 gap-5 ${showMap ? '' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
              {Array.from({ length: 4 }).map((_, i) => (
                <CardSkeleton key={i} />
              ))}
            </div>
          ) : businesses.length === 0 ? (
            <EmptyState
              icon={Compass}
              title={t.explore.emptyTitle}
              description={t.explore.emptyBody}
              action={
                <Button variant="outline" onClick={resetFilters}>
                  {t.explore.clearFilters}
                </Button>
              }
            />
          ) : (
            <>
              <div className={`grid grid-cols-1 gap-5 ${showMap ? '' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
                {businesses.map((b) => (
                  <BusinessCard
                    key={b.id}
                    business={b}
                    isFavorited={favoriteIds.has(b.id)}
                    onToggleFavorite={handleToggleFavorite}
                  />
                ))}
              </div>

              {meta && meta.totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => updateFilter('page', String(page - 1))}
                  >
                    {t.common.previous}
                  </Button>
                  <span className="text-xs font-medium text-ink-secondary tabular-nums">
                    Page {page} of {meta.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= meta.totalPages}
                    onClick={() => updateFilter('page', String(page + 1))}
                  >
                    {t.common.next}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>

        {showMap && (
          <div className="lg:col-span-4">
            <div className="sticky top-24">
              <InteractiveMap businesses={businesses} heightClass="h-[520px]" />
            </div>
          </div>
        )}
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink-primary/40"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative z-10 h-full w-80 overflow-y-auto bg-canvas p-4">
            <div className="mb-3 flex justify-end">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="rounded p-1.5 text-ink-primary hover:bg-surface"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {filterPanel}
          </div>
        </div>
      )}
    </div>
  );
}
