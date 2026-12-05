import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';

export function Footer() {
  const { t } = useI18n();

  return (
    <footer className="border-t border-border-hairline bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-ink-primary text-canvas">
                <Compass className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <span className="font-editorial text-xl font-medium text-ink-primary">LocalBook</span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-secondary">{t.footer.about}</p>
          </div>

          <div className="md:col-span-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {t.footer.discover}
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-ink-secondary">
              <li>
                <Link to="/explore?category=dining" className="hover:text-ink-primary">
                  Dining & Culinary
                </Link>
              </li>
              <li>
                <Link to="/explore?category=wellness" className="hover:text-ink-primary">
                  Wellness & Spa
                </Link>
              </li>
              <li>
                <Link to="/explore?category=experiences" className="hover:text-ink-primary">
                  Experiences & Culture
                </Link>
              </li>
              <li>
                <Link to="/ask" className="hover:text-accent">
                  {t.nav.askAi}
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {t.footer.company}
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-ink-secondary">
              <li>
                <Link to="/pricing" className="hover:text-ink-primary">
                  {t.nav.pricing}
                </Link>
              </li>
              <li>
                <Link to="/register?role=BUSINESS_OWNER" className="hover:text-ink-primary">
                  {t.home.ownerPromoSecondary}
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-ink-primary">
                  {t.nav.contact}
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {t.footer.legal}
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-ink-secondary">
              <li>
                <Link to="/terms" className="hover:text-ink-primary">
                  {t.footer.terms}
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-ink-primary">
                  {t.footer.privacy}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-border-hairline pt-8 text-xs text-ink-muted sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} {t.footer.copyright}</p>
          <p>Addis Ababa · London · New York</p>
        </div>
      </div>
    </footer>
  );
}
