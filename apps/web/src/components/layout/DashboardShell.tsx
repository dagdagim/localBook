import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ArrowLeft, Compass, Menu, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { clsx } from 'clsx';

export interface DashboardNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

export function DashboardShell({
  title,
  badge,
  items,
  children,
}: {
  title: string;
  badge: string;
  items: DashboardNavItem[];
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="mb-6 flex items-center justify-between px-2">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-ink-primary text-canvas">
              <Compass className="h-3.5 w-3.5" />
            </span>
            <span className="font-editorial text-lg font-medium text-ink-primary">LocalBook</span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded p-1 text-ink-muted lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 px-2">
          <span className="inline-block rounded-full bg-surface px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
            {badge}
          </span>
          <h2 className="mt-1.5 font-editorial text-lg font-medium text-ink-primary">{title}</h2>
        </div>

        <nav className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-accent-soft text-accent'
                      : 'text-ink-secondary hover:bg-surface hover:text-ink-primary',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border-hairline pt-4">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-ink-muted hover:bg-surface hover:text-ink-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Return to Public Site
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas">
      <aside className="hidden w-64 shrink-0 border-r border-border-hairline bg-elevated lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{navContent}</div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink-primary/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 bg-elevated shadow-elevated">{navContent}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-border-hairline bg-elevated px-4 sm:px-6 lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="inline-flex items-center gap-2 text-sm font-medium text-ink-primary"
          >
            <Menu className="h-4 w-4" />
            {title}
          </button>
          <Link to="/" className="text-xs font-medium text-accent">
            Public Site
          </Link>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
