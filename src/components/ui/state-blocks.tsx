import React from "react";

export type BadgeTone = "accent" | "success" | "warning" | "danger" | "neutral";

const BADGE_TONES: Record<BadgeTone, string> = {
  accent: "bg-accent-soft text-accent border-accent/20",
  success: "bg-[#e3f1e6] text-[#1d5b33] border-[#bddbc4]",
  warning: "bg-[#fbf0d9] text-[#6b4a0f] border-[#e8cfa0]",
  danger: "bg-[#fce8e6] text-[#9c1d16] border-[#f2c2be]",
  neutral: "bg-sand text-muted border-line",
};

/** Pill status indicator with consistent padding, typography, and accessible contrast. */
export function StatusBadge({
  children,
  tone = "neutral",
  className = "",
  testId,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
  testId?: string;
}) {
  return (
    <span
      data-testid={testId}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[0.75rem] font-semibold leading-5 whitespace-nowrap ${BADGE_TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/** Calm skeleton placeholder block used across dashboard, list, and detail loading states. */
export function LoadingSkeleton({
  label = "Loading…",
  variant = "card",
  rows = 3,
  testId,
}: {
  label?: string;
  variant?: "card" | "list" | "cards" | "metrics";
  rows?: number;
  testId?: string;
}) {
  return (
    <div role="status" aria-live="polite" data-testid={testId} className="space-y-4">
      <div className="flex items-center gap-2.5 text-[0.875rem] font-medium text-muted">
        <span className="spinner" aria-hidden="true" />
        <span>{label}</span>
      </div>
      {variant === "metrics" && (
        <div aria-hidden="true" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="card space-y-3 p-5">
              <div className="h-3.5 w-24 animate-pulse rounded-full bg-sand" />
              <div className="h-8 w-16 animate-pulse rounded-lg bg-sand" />
            </div>
          ))}
        </div>
      )}
      {variant === "cards" && (
        <div aria-hidden="true" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: rows }, (_, index) => (
            <div key={index} className="card space-y-3 overflow-hidden p-0 pb-5">
              <div className="aspect-4/3 w-full animate-pulse bg-sand" />
              <div className="space-y-2.5 px-5">
                <div className="h-5 w-1/2 animate-pulse rounded-md bg-sand" />
                <div className="h-4 w-5/6 animate-pulse rounded-md bg-sand" />
                <div className="h-3.5 w-2/3 animate-pulse rounded-md bg-sand" />
              </div>
            </div>
          ))}
        </div>
      )}
      {variant === "list" && (
        <div aria-hidden="true" className="card divide-y divide-line p-0">
          {Array.from({ length: rows }, (_, index) => (
            <div key={index} className="flex items-center justify-between gap-4 p-5">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-4 w-48 max-w-full animate-pulse rounded-md bg-sand" />
                <div className="h-3.5 w-72 max-w-full animate-pulse rounded-md bg-sand" />
              </div>
              <div className="h-9 w-24 shrink-0 animate-pulse rounded-full bg-sand" />
            </div>
          ))}
        </div>
      )}
      {variant === "card" && (
        <div aria-hidden="true" className="card space-y-3">
          <div className="h-5 w-44 animate-pulse rounded-md bg-sand" />
          <div className="h-4 w-full animate-pulse rounded-md bg-sand" />
          <div className="h-4 w-4/5 animate-pulse rounded-md bg-sand" />
        </div>
      )}
    </div>
  );
}

/** Consistent calm empty state container with optional icon and action. */
export function EmptyState({
  title,
  description,
  action,
  icon,
  testId,
}: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  testId?: string;
}) {
  return (
    <div className="card flex flex-col items-center justify-center px-6 py-12 text-center" data-testid={testId}>
      {icon && (
        <span aria-hidden="true" className="mb-4 flex size-14 items-center justify-center rounded-full bg-accent-soft text-accent">
          {icon}
        </span>
      )}
      <p className="font-serif text-[1.25rem] font-semibold text-text">{title}</p>
      {description && <p className="mt-1.5 max-w-md text-[0.9375rem] text-muted">{description}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}

/** Consistent error banner/card with retry affordance. */
export function ErrorCard({
  title = "Something went wrong",
  message,
  onRetry,
  retrying = false,
  action,
  testId,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
  action?: React.ReactNode;
  testId?: string;
}) {
  return (
    <div role="alert" className="card border-[#f2c2be] bg-[#fffcfb]" data-testid={testId}>
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#fce8e6] text-error">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v5M12 16h.01" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-text">{title}</p>
          <p className="mt-1 text-[0.9375rem] text-muted">{message}</p>
          {(onRetry || action) && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {onRetry && (
                <button type="button" className="secondary-button" aria-disabled={retrying ? true : undefined} onClick={onRetry}>
                  {retrying ? "Retrying…" : "Try again"}
                </button>
              )}
              {action}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
