import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Search, Sparkles } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { apiRequest } from '../../services/api';
import { Button } from '../ui/Button';

interface SuggestionResult {
  businesses: Array<{ id: string; name: string; slug: string; city: string; neighborhood: string }>;
  categories: Array<{ id: string; name: string; slug: string }>;
  locations: Array<{ city: string; neighborhood: string }>;
}

export function SearchBar({
  categories = [],
}: {
  categories?: Array<{ id: string; name: string; nameAm?: string | null; slug: string }>;
}) {
  const { t, pickLocalized } = useI18n();
  const navigate = useNavigate();

  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('');
  const [suggestions, setSuggestions] = useState<SuggestionResult | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) {
      setSuggestions(null);
      return;
    }
    const timer = setTimeout(() => {
      apiRequest<SuggestionResult>(`/businesses/suggestions?q=${encodeURIComponent(q.trim())}`)
        .then((res) => {
          setSuggestions(res.data);
          setShowDropdown(true);
        })
        .catch(() => {});
    }, 220);

    return () => clearTimeout(timer);
  }, [q]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowDropdown(false);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (city.trim()) params.set('city', city.trim());
    if (category) params.set('category', category);
    navigate(`/explore?${params.toString()}`);
  };

  return (
    <div className="relative">
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-2 rounded-card border border-border-hairline bg-elevated p-2 shadow-elevated md:grid-cols-12"
      >
        <div className="relative flex items-center gap-2 rounded-md px-3 py-2 md:col-span-4">
          <Search className="h-4 w-4 shrink-0 text-ink-muted" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onFocus={() => suggestions && setShowDropdown(true)}
            placeholder={t.hero.searchPlaceholder}
            className="w-full bg-transparent text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 border-t border-border-hairline px-3 py-2 md:col-span-3 md:border-l md:border-t-0">
          <MapPin className="h-4 w-4 shrink-0 text-ink-muted" />
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder={t.hero.locationPlaceholder}
            list="localbook-cities"
            className="w-full bg-transparent text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
          />
          <datalist id="localbook-cities">
            <option value="Addis Ababa" />
            <option value="London" />
            <option value="New York" />
          </datalist>
        </div>

        <div className="border-t border-border-hairline px-2 py-1.5 md:col-span-3 md:border-l md:border-t-0">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label={t.explore.category}
            className="h-full w-full bg-transparent text-sm text-ink-secondary focus:outline-none"
          >
            <option value="">{t.hero.anyCategory}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {pickLocalized(c.name, c.nameAm)}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <Button type="submit" className="h-full w-full">
            {t.hero.searchCta}
          </Button>
        </div>
      </form>

      {showDropdown &&
        suggestions &&
        (suggestions.businesses.length > 0 || suggestions.categories.length > 0) && (
          <div className="absolute left-0 right-0 top-full z-30 mt-2 rounded-card border border-border-hairline bg-elevated p-3 shadow-elevated">
            {suggestions.businesses.length > 0 && (
              <div>
                <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Venues
                </p>
                {suggestions.businesses.map((b) => (
                  <Link
                    key={b.id}
                    to={`/businesses/${b.slug}`}
                    onClick={() => setShowDropdown(false)}
                    className="flex items-center justify-between rounded-md px-2.5 py-2 text-sm hover:bg-surface"
                  >
                    <span className="font-medium text-ink-primary">{b.name}</span>
                    <span className="text-xs text-ink-muted">
                      {b.neighborhood}, {b.city}
                    </span>
                  </Link>
                ))}
              </div>
            )}
            {suggestions.categories.length > 0 && (
              <div className="mt-2 border-t border-border-hairline pt-2">
                <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Categories
                </p>
                {suggestions.categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setShowDropdown(false);
                      navigate(`/explore?category=${c.slug}`);
                    }}
                    className="block w-full rounded-md px-2.5 py-1.5 text-left text-sm text-ink-secondary hover:bg-surface"
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            )}
            <div className="mt-2 border-t border-border-hairline pt-2">
              <Link
                to={`/ask?q=${encodeURIComponent(q)}`}
                onClick={() => setShowDropdown(false)}
                className="flex items-center gap-2 rounded-md px-2.5 py-2 text-xs font-semibold text-accent hover:bg-accent-soft"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Ask LocalBook AI about “{q}”
              </Link>
            </div>
          </div>
        )}
    </div>
  );
}
