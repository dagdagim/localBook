import React from 'react';
import { clsx } from 'clsx';
import { Star } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('animate-pulse rounded-md bg-surface', className)} />;
}

export function CardSkeleton() {
  return (
    <div className="overflow-hidden rounded-card border border-border-hairline bg-elevated">
      <Skeleton className="h-52 w-full rounded-none" />
      <div className="space-y-3 p-4">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <div className="flex justify-between pt-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-20" />
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-border-strong bg-elevated px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-ink-secondary">
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </div>
      <h3 className="mt-4 font-editorial text-xl font-medium text-ink-primary">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function RatingStars({
  rating,
  count,
  size = 'sm',
}: {
  rating: number;
  count?: number;
  size?: 'sm' | 'md';
}) {
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <Star
        className={clsx(
          'fill-ochre-star text-ochre-star',
          size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4',
        )}
      />
      <span className={clsx('font-semibold text-ink-primary', size === 'sm' ? 'text-xs' : 'text-sm')}>
        {rating > 0 ? rating.toFixed(1) : 'New'}
      </span>
      {count !== undefined && (
        <span className={clsx('text-ink-muted', size === 'sm' ? 'text-xs' : 'text-sm')}>
          ({count})
        </span>
      )}
    </span>
  );
}
