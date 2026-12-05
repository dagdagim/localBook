import React from 'react';
import { Outlet } from 'react-router-dom';
import {
  Bell,
  Building2,
  CalendarDays,
  Clock,
  CreditCard,
  LayoutDashboard,
  ListChecks,
  MessageSquareText,
  Sparkles,
  User,
} from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { DashboardShell, type DashboardNavItem } from '../../components/layout/DashboardShell';

export function OwnerLayout() {
  const { t } = useI18n();

  const items: DashboardNavItem[] = [
    { to: '/owner', label: t.owner.overview, icon: LayoutDashboard, end: true },
    { to: '/owner/listings', label: t.owner.listings, icon: Building2 },
    { to: '/owner/services', label: t.owner.services, icon: ListChecks },
    { to: '/owner/availability', label: t.owner.availability, icon: Clock },
    { to: '/owner/bookings', label: t.owner.bookings, icon: CalendarDays },
    { to: '/owner/transactions', label: t.owner.transactions, icon: CreditCard },
    { to: '/owner/subscription', label: t.owner.subscription, icon: Sparkles },
    { to: '/owner/reviews', label: t.owner.reviews, icon: MessageSquareText },
    { to: '/owner/notifications', label: t.nav.notifications, icon: Bell },
    { to: '/owner/profile', label: t.nav.profile, icon: User },
  ];

  return (
    <DashboardShell title={t.owner.dashboardTitle} badge="Business Portal" items={items}>
      <Outlet />
    </DashboardShell>
  );
}
