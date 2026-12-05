import React from 'react';
import { clsx } from 'clsx';

type BadgeTone = 'neutral' | 'accent' | 'sage' | 'ochre' | 'crimson';

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide',
        {
          'bg-surface text-ink-secondary border border-border-hairline': tone === 'neutral',
          'bg-accent-soft text-accent border border-accent/20': tone === 'accent',
          'bg-sage-soft text-sage border border-sage/20': tone === 'sage',
          'bg-ochre-soft text-ochre border border-ochre/20': tone === 'ochre',
          'bg-crimson-soft text-crimson border border-crimson/20': tone === 'crimson',
        },
        className,
      )}
    >
      {children}
    </span>
  );
}
