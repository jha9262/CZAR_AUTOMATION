import React, { useEffect } from 'react';
import { X, AlertCircle, CheckCircle2, Inbox, ChevronLeft, ChevronRight } from 'lucide-react';
import { FUELS } from '../../data/fuelmasterEngine';
import type { FuelKey } from '../../types/fuelmaster';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'neutral' | 'purple' | 'info';

const BADGE_CLASSES: Record<BadgeTone, { bg: string; dot: string }> = {
  success: { bg: 'bg-[#ECFDF3] text-[#027A48]', dot: 'bg-[#12B76A]' },
  warning: { bg: 'bg-[#FFFAEB] text-[#B54708]', dot: 'bg-[#F79009]' },
  danger: { bg: 'bg-[#FEF3F2] text-[#B42318]', dot: 'bg-[#F04438]' },
  neutral: { bg: 'bg-[#F3F4F6] text-[#4B5563]', dot: 'bg-[#6B7280]' },
  purple: { bg: 'bg-[#F4F3FF] text-[#5925DC]', dot: 'bg-[#6246EA]' },
  info: { bg: 'bg-[#EFF8FF] text-[#175CD3]', dot: 'bg-[#2E90FA]' },
};

export function StatusBadge({
  tone,
  children,
  icon,
}: {
  tone: BadgeTone;
  children: React.ReactNode;
  icon?: React.ReactNode;
}) {
  const s = BADGE_CLASSES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${s.bg}`}
    >
      {icon ? icon : <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${s.dot}`} aria-hidden="true" />}
      {children}
    </span>
  );
}

export function FuelDot({ fuel, suffix }: { fuel: FuelKey; suffix?: string }) {
  const meta = FUELS[fuel];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-800 whitespace-nowrap">
      <span
        className="h-2 w-2 rounded-full shrink-0"
        style={{ backgroundColor: meta.color }}
        aria-hidden="true"
      />
      {meta.name}
      {suffix && <span className="font-mono text-[11px] text-gray-500">{suffix}</span>}
    </span>
  );
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
}) {
  const base =
    'inline-flex items-center justify-center gap-1.5 font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246EA] disabled:opacity-45 disabled:pointer-events-none cursor-pointer';
  const sizes = {
    sm: 'h-8 px-2.5 text-xs',
    md: 'h-9 px-3.5 text-sm',
  };
  const variants = {
    primary: 'bg-[#6246EA] hover:bg-[#5238D4] text-white shadow-[0_1px_2px_rgba(16,24,40,0.08)]',
    secondary:
      'bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 shadow-[0_1px_2px_rgba(16,24,40,0.04)]',
    danger: 'bg-[#D92D20] hover:bg-[#B42318] text-white shadow-[0_1px_2px_rgba(16,24,40,0.08)]',
    ghost: 'text-gray-600 hover:bg-gray-100 hover:text-gray-900',
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function KpiCard({
  label,
  icon,
  value,
  subValue,
  footerLeft,
  footerRight,
  headerRight,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  value?: React.ReactNode;
  subValue?: React.ReactNode;
  footerLeft?: React.ReactNode;
  footerRight?: React.ReactNode;
  headerRight?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-gray-200/90 rounded-xl p-1.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col">
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {icon && <span className="text-gray-400 shrink-0">{icon}</span>}
          <span className="text-[11px] font-semibold tracking-wider text-gray-600 uppercase truncate">
            {label}
          </span>
        </div>
        {headerRight && <div className="shrink-0">{headerRight}</div>}
      </div>
      <div className="bg-[#F8F9FA] rounded-lg px-3.5 py-3 flex-1 flex flex-col justify-between">
        {children ? (
          children
        ) : (
          <>
            <div>
              <div className="text-2xl font-semibold text-gray-900 tabular-nums tracking-tight leading-tight">
                {value}
              </div>
              {subValue && <div className="text-xs text-gray-500 mt-1 tabular-nums">{subValue}</div>}
            </div>
            {(footerLeft || footerRight) && (
              <div className="flex items-center justify-between gap-2 mt-3 pt-1 text-xs">
                <span className="text-gray-600 truncate">{footerLeft}</span>
                <span className="text-gray-400 whitespace-nowrap shrink-0">{footerRight}</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
}: {
  options: Array<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (v: T) => void;
  size?: 'sm' | 'md';
}) {
  return (
    <div
      role="tablist"
      className="inline-flex max-w-full overflow-x-auto items-center gap-0.5 bg-[#F4F5F7] p-1 rounded-lg border border-gray-200/70"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-md font-medium transition-colors whitespace-nowrap cursor-pointer ${
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs'
            } ${
              active
                ? 'bg-white text-gray-900 shadow-[0_1px_2px_rgba(16,24,40,0.08)]'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <span>{opt.label}</span>
            {opt.count != null && (
              <span
                className={`text-[11px] tabular-nums ${
                  active ? 'text-[#6246EA] font-semibold' : 'text-gray-400'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900 tracking-tight leading-snug">{title}</h1>
        <p className="text-sm text-gray-500 mt-0.5">{description}</p>
      </div>
      {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  headerRight,
  footer,
  maxWidth = 'max-w-lg',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-gray-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`bg-white border border-gray-200 rounded-xl shadow-2xl w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-100">
          <div className="min-w-0">
            {subtitle && (
              <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                {subtitle}
              </div>
            )}
            <h2 className="text-base font-semibold text-gray-900 truncate">{title}</h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {headerRight}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="px-5 py-4 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 bg-[#F9FAFB] border-t border-gray-100 flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Pagination({
  page,
  totalItems,
  perPage,
  onChange,
  label = 'records',
}: {
  page: number;
  totalItems: number;
  perPage: number;
  onChange: (p: number) => void;
  label?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
  const cur = Math.min(Math.max(1, page), totalPages);
  const from = totalItems === 0 ? 0 : (cur - 1) * perPage + 1;
  const to = Math.min(cur * perPage, totalItems);

  const pages: Array<number | '…'> = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - cur) <= 1) {
      pages.push(p);
    } else if (pages[pages.length - 1] !== '…') {
      pages.push('…');
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-gray-100 bg-white text-xs text-gray-500">
      <span className="tabular-nums">
        Showing <strong className="text-gray-800">{from}–{to}</strong> of{' '}
        <strong className="text-gray-800">{totalItems}</strong> {label}
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={cur <= 1}
          onClick={() => onChange(cur - 1)}
          aria-label="Previous page"
          className="h-7 w-7 rounded-md border border-gray-200 inline-flex items-center justify-center text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        {pages.map((p, i) =>
          p === '…' ? (
            <span key={`e-${i}`} className="px-1.5 text-gray-400">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onChange(p)}
              className={`h-7 min-w-7 px-2 rounded-md text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                p === cur
                  ? 'bg-[#6246EA] text-white'
                  : 'border border-gray-200 text-gray-700 hover:bg-gray-50'
              }`}
            >
              {p}
            </button>
          )
        )}
        <button
          type="button"
          disabled={cur >= totalPages}
          onClick={() => onChange(cur + 1)}
          aria-label="Next page"
          className="h-7 w-7 rounded-md border border-gray-200 inline-flex items-center justify-center text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function BulkActionBar({
  count,
  onClear,
  actions,
}: {
  count: number;
  onClear: () => void;
  actions: Array<{ label: string; icon?: React.ReactNode; onClick: () => void; danger?: boolean }>;
}) {
  if (count <= 0) return null;
  return (
    <div
      role="region"
      aria-label="Bulk actions"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 bg-[#1B1C20] text-white rounded-xl px-4 py-2.5 shadow-2xl border border-white/10 flex items-center gap-3 text-xs font-medium"
    >
      <span className="tabular-nums text-gray-200 pr-2 border-r border-white/15">
        {count} Selected
      </span>
      <div className="flex items-center gap-1.5">
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={a.onClick}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
              a.danger ? 'hover:bg-red-500/20 text-red-300' : 'hover:bg-white/10 text-gray-100'
            }`}
          >
            {a.icon}
            {a.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onClear}
        aria-label="Clear selection"
        className="ml-1 h-6 w-6 rounded-md inline-flex items-center justify-center text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="h-10 w-10 rounded-lg bg-gray-100 text-gray-400 flex items-center justify-center mb-3">
        <Inbox className="h-5 w-5" />
      </div>
      <p className="text-sm font-medium text-gray-900">{title}</p>
      <p className="text-xs text-gray-500 mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingTableSkeleton({ rows = 5, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
      <div className="h-10 bg-[#F9FAFB] border-b border-gray-200 px-4 flex items-center gap-4">
        {Array.from({ length: cols }).map((_, i) => (
          <div key={i} className="h-3 bg-gray-200 rounded flex-1 animate-pulse" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="h-12 border-b border-gray-100 px-4 flex items-center gap-4">
          {Array.from({ length: cols }).map((_, c) => (
            <div key={c} className="h-3 bg-gray-100 rounded flex-1 animate-pulse" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function ErrorBanner({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/80 px-4 py-3 text-sm"
    >
      <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="font-medium text-red-900">{title}</p>
        <p className="text-xs text-red-700 mt-0.5">{message}</p>
      </div>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function ToastBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 bg-[#1B1C20] text-white text-xs font-medium px-4 py-2.5 rounded-xl shadow-xl border border-white/10 flex items-center gap-2"
    >
      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
