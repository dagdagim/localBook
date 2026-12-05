import React from 'react';
import { Outlet } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Building2,
  CalendarDays,
  CreditCard,
  FolderTree,
  LayoutDashboard,
  MessageSquareWarning,
  Settings,
  Users,
} from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { DashboardShell, type DashboardNavItem } from '../../components/layout/DashboardShell';

export function AdminLayout() {
  const { t } = useI18n();

  const items: DashboardNavItem[] = [
    { to: '/admin', label: t.admin.overview, icon: LayoutDashboard, end: true },
    { to: '/admin/businesses', label: t.admin.businesses, icon: Building2 },
    { to: '/admin/users', label: t.admin.users, icon: Users },
    { to: '/admin/categories', label: t.admin.categories, icon: FolderTree },
    { to: '/admin/bookings', label: t.admin.bookings, icon: CalendarDays },
    { to: '/admin/finance', label: `${t.admin.transactions} & SaaS`, icon: CreditCard },
    { to: '/admin/reviews', label: t.admin.reviews, icon: MessageSquareWarning },
    { to: '/admin/reports', label: 'Reports & Support', icon: BarChart3 },
    { to: '/admin/audit-logs', label: t.admin.auditLogs, icon: Activity },
    { to: '/admin/settings', label: t.admin.settings, icon: Settings },
  ];

  return (
    <DashboardShell title={t.admin.dashboardTitle} badge="Administrator" items={items}>
      <Outlet />
    </DashboardShell>
  );
}
