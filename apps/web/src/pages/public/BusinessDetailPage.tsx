import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CalendarCheck,
  Clock,
  ExternalLink,
  Globe,
  Heart,
  Mail,
  MapPin,
  Phone,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { apiRequest } from '../../services/api';
import { BookingModal } from '../../components/booking/BookingModal';
import type { BusinessSummary } from '../../components/discovery/BusinessCard';
import { InteractiveMap } from '../../components/discovery/InteractiveMap';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { RatingStars, Skeleton } from '../../components/ui/Feedback';

interface BusinessDetail extends BusinessSummary {
  description: string;
  descriptionAm?: string | null;
  addressLine1: string;
  country: string;
  email: string;
  phone: string;
  website?: string | null;
  cancellationPolicyHours: number;
  reschedulePolicyHours: number;
  cancellationPolicyText?: string | null;
  isFavorited: boolean;
  ratingBreakdown: Record<string, number>;
  openingHours: Array<{
    dayOfWeek: number;
    openTime: string;
    closeTime: string;
    isClosed: boolean;
  }>;
  services: Array<{
    id: string;
    name: string;
    nameAm?: string | null;
    description?: string | null;
    durationMinutes: number;
    priceCents: number;
    currency: string;
    capacity: number;
  }>;
  reviews: Array<{
    id: string;
    rating: number;
    title: string;
    comment: string;
    ownerReply?: string | null;
    ownerRepliedAt?: string | null;
    createdAt: string;
    customer: { id: string; name: string };
  }>;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function BusinessDetailPage() {
  const { slug } = useParams();
  const { user } = useAuth();
  const { t, pickLocalized } = useI18n();
  const { toast } = useToast();

  const [business, setBusiness] = useState<BusinessDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [favorited, setFavorited] = useState(false);
  const [selectedService, setSelectedService] = useState<BusinessDetail['services'][number] | null>(
    null,
  );

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiRequest<BusinessDetail>(`/businesses/${slug}`)
      .then((res) => {
        setBusiness(res.data);
        setFavorited(res.data.isFavorited);

        // Persist guest recently-viewed list locally
        try {
          const existing = JSON.parse(localStorage.getItem('localbook_recent') || '[]') as BusinessSummary[];
          const filtered = existing.filter((x) => x.id !== res.data.id);
          const updated = [res.data, ...filtered].slice(0, 6);
          localStorage.setItem('localbook_recent', JSON.stringify(updated));
        } catch {
          // Ignore storage error
        }
      })
      .catch(() => setBusiness(null))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleFavorite = async () => {
    if (!business) return;
    if (!user) {
      toast({ tone: 'info', title: 'Sign in to save venues' });
      return;
    }
    const res = await apiRequest<{ favorited: boolean }>(`/users/favorites/${business.id}`, {
      method: 'POST',
    });
    setFavorited(res.data.favorited);
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share && business) {
      try {
        await navigator.share({ title: business.name, url });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(url);
    toast({ tone: 'success', title: t.business.linkCopied });
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!business) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-editorial text-3xl">Venue not found</h1>
        <Link to="/explore" className="mt-4 inline-block text-sm font-semibold text-accent hover:underline">
          Return to Explore
        </Link>
      </div>
    );
  }

  const title = pickLocalized(business.name, business.nameAm);
  const tagline = pickLocalized(business.tagline, business.taglineAm);
  const description = pickLocalized(business.description, business.descriptionAm);
  const photos = business.photos?.length
    ? business.photos
    : [{ url: '/images/venues/dining-romantic.jpg', caption: title }];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb + Top Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <nav className="flex items-center gap-2 text-xs text-ink-muted">
          <Link to="/explore" className="hover:text-ink-primary">
            {t.nav.explore}
          </Link>
          <span>/</span>
          {business.category && (
            <>
              <Link to={`/explore?category=${business.category.slug}`} className="hover:text-ink-primary">
                {pickLocalized(business.category.name, business.category.nameAm)}
              </Link>
              <span>/</span>
            </>
          )}
          <span className="text-ink-primary">{business.city}</span>
        </nav>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleShare}>
            <Share2 className="h-3.5 w-3.5" />
            {t.business.share}
          </Button>
          <Button variant={favorited ? 'primary' : 'outline'} size="sm" onClick={handleFavorite}>
            <Heart className={`h-3.5 w-3.5 ${favorited ? 'fill-current' : ''}`} />
            {favorited ? t.business.saved : t.business.save}
          </Button>
        </div>
      </div>

      {/* Venue Title */}
      <div className="mt-5">
        <div className="flex flex-wrap items-center gap-3">
          {business.category && (
            <Badge tone="accent">{pickLocalized(business.category.name, business.category.nameAm)}</Badge>
          )}
          <RatingStars rating={business.averageRating} count={business.reviewCount} size="md" />
          <span className="flex items-center gap-1 text-xs text-ink-muted">
            <MapPin className="h-3.5 w-3.5" />
            {business.addressLine1}, {business.neighborhood}, {business.city}
          </span>
        </div>
        <h1 className="mt-3 font-editorial text-4xl font-normal tracking-tight text-ink-primary sm:text-5xl">
          {title}
        </h1>
        <p className="mt-2 max-w-3xl text-base text-ink-secondary">{tagline}</p>
      </div>

      {/* Editorial Photo Gallery */}
      <div className="mt-7 grid grid-cols-1 gap-3 overflow-hidden rounded-card md:grid-cols-12">
        <div className={photos.length > 1 ? 'md:col-span-8' : 'md:col-span-12'}>
          <img
            src={photos[0]!.url}
            alt={photos[0]!.caption || title}
            className="h-72 w-full rounded-card object-cover sm:h-[420px]"
          />
        </div>
        {photos.length > 1 && (
          <div className="grid grid-cols-2 gap-3 md:col-span-4 md:grid-cols-1">
            {photos.slice(1, 3).map((p, idx) => (
              <img
                key={idx}
                src={p.url}
                alt={p.caption || title}
                className="h-36 w-full rounded-card object-cover sm:h-[204px]"
              />
            ))}
          </div>
        )}
      </div>

      {/* Main Content + Booking Sidebar */}
      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="space-y-10 lg:col-span-7">
          {/* Services Menu */}
          <section>
            <h2 className="font-editorial text-2xl font-medium text-ink-primary">
              {t.business.servicesTitle}
            </h2>
            <p className="mt-1 text-xs text-ink-muted">{t.business.selectService}</p>

            <div className="mt-4 divide-y divide-border-hairline rounded-card border border-border-hairline bg-elevated">
              {business.services.map((svc) => (
                <div
                  key={svc.id}
                  className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <h3 className="font-semibold text-ink-primary">
                      {pickLocalized(svc.name, svc.nameAm)}
                    </h3>
                    {svc.description && (
                      <p className="mt-1 text-xs text-ink-secondary">{svc.description}</p>
                    )}
                    <div className="mt-2 flex items-center gap-3 text-xs text-ink-muted tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {svc.durationMinutes} {t.business.duration}
                      </span>
                      <span>·</span>
                      <span className="font-semibold text-ink-primary">
                        {svc.priceCents === 0 ? 'Free' : `$${(svc.priceCents / 100).toFixed(2)}`}
                      </span>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => setSelectedService(svc)}
                    data-testid={`book-service-${svc.id}`}
                  >
                    <CalendarCheck className="h-3.5 w-3.5" />
                    {t.business.bookThisService}
                  </Button>
                </div>
              ))}
            </div>
          </section>

          {/* Narrative */}
          <section>
            <h2 className="font-editorial text-2xl font-medium text-ink-primary">
              {t.business.aboutTitle}
            </h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
              {description}
            </p>
          </section>

          {/* Interactive Map */}
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-2xl font-medium text-ink-primary">
                  {t.business.locationTitle}
                </h2>
                <p className="mt-1 mb-4 text-xs text-ink-muted">
                  {business.addressLine1}, {business.neighborhood}, {business.city}, {business.country}
                </p>
              </div>
              <a
                href={`https://www.openstreetmap.org/directions?to=${business.latitude},${business.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="mb-4 inline-flex items-center gap-1.5 rounded-button border border-border-strong bg-elevated px-3 py-1.5 text-xs font-medium text-ink-primary hover:border-ink-primary"
              >
                <ExternalLink className="h-3.5 w-3.5 text-accent" />
                Get Directions
              </a>
            </div>
            <InteractiveMap businesses={[business]} activeId={business.id} heightClass="h-72" />
          </section>

          {/* Verified Reviews */}
          <section>
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl font-medium text-ink-primary">
                {t.business.reviewsTitle}
              </h2>
              <RatingStars rating={business.averageRating} count={business.reviewCount} size="md" />
            </div>

            {business.reviews.length > 0 && (
              <div className="mt-4 grid grid-cols-1 gap-2 rounded-card border border-border-hairline bg-elevated p-4 sm:grid-cols-5">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = business.ratingBreakdown?.[String(star)] ?? 0;
                  const pct = business.reviewCount > 0 ? Math.round((count / business.reviewCount) * 100) : 0;
                  return (
                    <div key={star} className="space-y-1">
                      <div className="flex justify-between text-[11px] tabular-nums text-ink-secondary">
                        <span>{star}★</span>
                        <span>{count}</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                        <div className="h-full bg-ochre-star" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {business.reviews.length === 0 ? (
              <p className="mt-4 rounded-card border border-border-hairline bg-elevated p-5 text-sm text-ink-muted">
                {t.business.noReviews}
              </p>
            ) : (
              <div className="mt-5 space-y-4">
                {business.reviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="rounded-card border border-border-hairline bg-elevated p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-ink-primary">{rev.customer.name}</p>
                        <p className="text-[11px] text-ink-muted">
                          Verified Booking · {new Date(rev.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <RatingStars rating={rev.rating} />
                    </div>
                    <h4 className="mt-3 text-sm font-semibold text-ink-primary">{rev.title}</h4>
                    <p className="mt-1 text-sm leading-relaxed text-ink-secondary">{rev.comment}</p>
                    {rev.ownerReply && (
                      <div className="mt-3 rounded-md border-l-2 border-accent bg-surface p-3 text-xs text-ink-secondary">
                        <span className="block font-semibold text-ink-primary">
                          {t.business.ownerResponse}
                        </span>
                        <p className="mt-1">{rev.ownerReply}</p>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Sticky Sidebar Info */}
        <aside className="space-y-6 lg:col-span-5">
          <div className="sticky top-24 space-y-6">
            <div className="rounded-card border border-border-hairline bg-elevated p-6 shadow-editorial">
              <h3 className="font-editorial text-xl font-medium text-ink-primary">
                {t.business.hoursTitle}
              </h3>
              <dl className="mt-4 space-y-2 text-xs">
                {business.openingHours.map((h) => (
                  <div
                    key={h.dayOfWeek}
                    className="flex items-center justify-between border-b border-border-hairline/60 pb-1.5"
                  >
                    <dt className="font-medium text-ink-secondary">{WEEKDAYS[h.dayOfWeek]}</dt>
                    <dd className="tabular-nums text-ink-primary">
                      {h.isClosed ? t.business.closed : `${h.openTime} – ${h.closeTime}`}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-6 space-y-2.5 border-t border-border-hairline pt-4 text-xs text-ink-secondary">
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-ink-muted" />
                  <span>{business.phone}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-ink-muted" />
                  <span>{business.email}</span>
                </div>
                {business.website && (
                  <div className="flex items-center gap-2">
                    <Globe className="h-3.5 w-3.5 text-ink-muted" />
                    <a
                      href={business.website}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent hover:underline"
                    >
                      {business.website}
                    </a>
                  </div>
                )}
              </div>

              <div className="mt-6 rounded-md bg-surface p-4 text-xs text-ink-secondary">
                <div className="flex items-center gap-1.5 font-semibold text-ink-primary">
                  <ShieldCheck className="h-4 w-4 text-sage" />
                  {t.business.policyTitle}
                </div>
                <p className="mt-1.5 leading-relaxed">
                  {business.cancellationPolicyText ||
                    `${t.business.freeCancelPrefix} ${business.cancellationPolicyHours} ${t.business.hoursBefore}`}
                </p>
              </div>

              {business.services[0] && (
                <Button
                  className="mt-6 w-full"
                  size="lg"
                  onClick={() => setSelectedService(business.services[0]!)}
                >
                  {t.home.bookNow}
                </Button>
              )}
            </div>
          </div>
        </aside>
      </div>

      <BookingModal
        open={Boolean(selectedService)}
        onClose={() => setSelectedService(null)}
        businessId={business.id}
        businessName={title}
        service={selectedService}
      />
    </div>
  );
}
