import React from 'react';
import { clsx } from 'clsx';

interface BaseProps {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & BaseProps
>(({ label, error, hint, className, id, ...props }, ref) => {
  const generatedId = React.useId();
  const inputId = id || props.name || generatedId;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold tracking-wide text-ink-secondary">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        className={clsx(
          'w-full rounded-md border bg-elevated px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted transition-colors focus:outline-none focus:ring-2 focus:ring-accent/25',
          error ? 'border-crimson focus:border-crimson' : 'border-border-hairline focus:border-accent',
          className,
        )}
        {...props}
      />
      {error && <p className="text-xs text-crimson">{error}</p>}
      {!error && hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </div>
  );
});
Input.displayName = 'Input';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & BaseProps
>(({ label, error, className, id, children, ...props }, ref) => {
  const generatedId = React.useId();
  const selectId = id || props.name || generatedId;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={selectId} className="block text-xs font-semibold tracking-wide text-ink-secondary">
          {label}
        </label>
      )}
      <select
        ref={ref}
        id={selectId}
        className={clsx(
          'w-full rounded-md border bg-elevated px-3.5 py-2.5 text-sm text-ink-primary transition-colors focus:outline-none focus:ring-2 focus:ring-accent/25',
          error ? 'border-crimson' : 'border-border-hairline focus:border-accent',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-xs text-crimson">{error}</p>}
    </div>
  );
});
Select.displayName = 'Select';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & BaseProps
>(({ label, error, className, id, ...props }, ref) => {
  const generatedId = React.useId();
  const areaId = id || props.name || generatedId;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={areaId} className="block text-xs font-semibold tracking-wide text-ink-secondary">
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        id={areaId}
        className={clsx(
          'w-full rounded-md border bg-elevated px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted transition-colors focus:outline-none focus:ring-2 focus:ring-accent/25',
          error ? 'border-crimson' : 'border-border-hairline focus:border-accent',
          className,
        )}
        {...props}
      />
      {error && <p className="text-xs text-crimson">{error}</p>}
    </div>
  );
});
Textarea.displayName = 'Textarea';
