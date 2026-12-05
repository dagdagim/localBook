import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookmarkCheck,
  CalendarDays,
  ChevronDown,
  Compass,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { apiRequest } from '../../services/api';
import { Button } from '../ui/Button';

export function Navbar() {
  const { user, logout } = useAuth();
  const { t, language, setLanguage } = useI18n();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    apiRequest<{ unreadCount: number }>('/notifications?limit=1')
      .then((res) => setUnreadCount(res.data.unreadCount))
      .catch(() => {});
  }, [user]);

  const toggleLanguage = async () => {
    const next = language === 'en' ? 'am' : 'en';
    setLanguage(next);
    if (user) {
      apiRequest('/users/profile', {
        method: 'PATCH',
        body: { preferredLanguage: next },
      }).catch(() => {});
    }
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    setMobileOpen(false);
    await logout();
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors ${
      isActive ? 'text-accent' : 'text-ink-secondary hover:text-ink-primary'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-border-hairline bg-canvas/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-ink-primary text-canvas">
              <Compass className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <span className="font-editorial text-xl font-medium tracking-tight text-ink-primary">
              LocalBook
            </span>
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            <NavLink to="/explore" className={navLinkClass}>
              {t.nav.explore}
            </NavLink>
            <NavLink to="/ask" className={navLinkClass}>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-accent" />
                {t.nav.askAi}
              </span>
            </NavLink>
            <NavLink to="/pricing" className={navLinkClass}>
              {t.nav.pricing}
            </NavLink>
            <NavLink to="/contact" className={navLinkClass}>
              {t.nav.contact}
            </NavLink>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleLanguage}
            data-testid="language-switcher"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-hairline bg-elevated px-2.5 text-xs font-semibold text-ink-secondary transition-colors hover:bg-surface hover:text-ink-primary"
            title="Switch language (English / Amharic)"
          >
            <Globe className="h-3.5 w-3.5 text-ink-muted" />
            <span>{language === 'en' ? 'EN · አማ' : 'አማ · EN'}</span>
          </button>

          {user ? (
            <div className="relative flex items-center gap-2">
              <Link
                to="/account/notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-md border border-border-hairline bg-elevated text-ink-secondary hover:bg-surface hover:text-ink-primary"
                aria-label={t.nav.notifications}
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="hidden items-center gap-2 rounded-md border border-border-hairline bg-elevated px-3 py-1.5 text-sm font-medium text-ink-primary hover:bg-surface sm:inline-flex"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="max-w-[120px] truncate">{user.name.split(' ')[0]}</span>
                <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 top-12 z-40 w-60 rounded-card border border-border-hairline bg-elevated p-1.5 shadow-elevated">
                    <div className="border-b border-border-hairline px-3 py-2">
                      <p className="truncate text-sm font-semibold text-ink-primary">{user.name}</p>
                      <p className="truncate text-xs text-ink-muted">{user.email}</p>
                    </div>
                    <div className="py-1">
                      <Link
                        to="/account/bookings"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-ink-secondary hover:bg-surface hover:text-ink-primary"
                      >
                        <CalendarDays className="h-4 w-4" />
                        {t.nav.myBookings}
                      </Link>
                      <Link
                        to="/account/favorites"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-ink-secondary hover:bg-surface hover:text-ink-primary"
                      >
                        <BookmarkCheck className="h-4 w-4" />
                        {t.nav.favorites}
                      </Link>
                      <Link
                        to="/account/profile"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-ink-secondary hover:bg-surface hover:text-ink-primary"
                      >
                        <User className="h-4 w-4" />
                        {t.nav.profile}
                      </Link>
                      {(user.role === 'BUSINESS_OWNER' || user.role === 'ADMIN') && (
                        <Link
                          to="/owner"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-accent hover:bg-accent-soft"
                        >
                          <LayoutDashboard className="h-4 w-4" />
                          {t.nav.ownerPortal}
                        </Link>
                      )}
                      {user.role === 'ADMIN' && (
                        <Link
                          to="/admin"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-ink-primary hover:bg-surface"
                        >
                          <ShieldCheck className="h-4 w-4 text-sage" />
                          {t.nav.adminPortal}
                        </Link>
                      )}
                    </div>
                    <div className="border-t border-border-hairline pt-1">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm text-crimson hover:bg-crimson-soft"
                      >
                        <LogOut className="h-4 w-4" />
                        {t.nav.signOut}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                to="/login"
                className="inline-flex h-8 items-center justify-center rounded-md px-3 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface hover:text-ink-primary"
              >
                {t.nav.signIn}
              </Link>
              <Link
                to="/register"
                className="inline-flex h-8 items-center justify-center rounded-md bg-accent px-3 text-xs font-medium text-white transition-colors hover:bg-accent-hover"
              >
                {t.nav.getStarted}
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-border-hairline bg-elevated text-ink-primary md:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-border-hairline bg-elevated px-4 py-4 md:hidden">
          <div className="flex flex-col space-y-2">
            <Link
              to="/explore"
              onClick={() => setMobileOpen(false)}
              className="rounded-md px-3 py-2 text-sm font-medium text-ink-primary hover:bg-surface"
            >
              {t.nav.explore}
            </Link>
            <Link
              to="/ask"
              onClick={() => setMobileOpen(false)}
              className="rounded-md px-3 py-2 text-sm font-medium text-accent hover:bg-accent-soft"
            >
              {t.nav.askAi}
            </Link>
            <Link
              to="/pricing"
              onClick={() => setMobileOpen(false)}
              className="rounded-md px-3 py-2 text-sm font-medium text-ink-primary hover:bg-surface"
            >
              {t.nav.pricing}
            </Link>
            <Link
              to="/contact"
              onClick={() => setMobileOpen(false)}
              className="rounded-md px-3 py-2 text-sm font-medium text-ink-primary hover:bg-surface"
            >
              {t.nav.contact}
            </Link>
            {user ? (
              <>
                <div className="my-2 border-t border-border-hairline" />
                <Link
                  to="/account/bookings"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md px-3 py-2 text-sm text-ink-secondary hover:bg-surface"
                >
                  {t.nav.myBookings}
                </Link>
                <Link
                  to="/account/favorites"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md px-3 py-2 text-sm text-ink-secondary hover:bg-surface"
                >
                  {t.nav.favorites}
                </Link>
                <Link
                  to="/account/profile"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md px-3 py-2 text-sm text-ink-secondary hover:bg-surface"
                >
                  {t.nav.profile}
                </Link>
                {(user.role === 'BUSINESS_OWNER' || user.role === 'ADMIN') && (
                  <Link
                    to="/owner"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-md px-3 py-2 text-sm font-medium text-accent hover:bg-accent-soft"
                  >
                    {t.nav.ownerPortal}
                  </Link>
                )}
                {user.role === 'ADMIN' && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-md px-3 py-2 text-sm font-medium text-sage hover:bg-sage-soft"
                  >
                    {t.nav.adminPortal}
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-md px-3 py-2 text-left text-sm font-medium text-crimson hover:bg-crimson-soft"
                >
                  {t.nav.signOut}
                </button>
              </>
            ) : (
              <div className="flex gap-2 pt-3">
                <Link to="/login" onClick={() => setMobileOpen(false)} className="flex-1">
                  <Button variant="outline" className="w-full">
                    {t.nav.signIn}
                  </Button>
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)} className="flex-1">
                  <Button variant="primary" className="w-full">
                    {t.nav.getStarted}
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
