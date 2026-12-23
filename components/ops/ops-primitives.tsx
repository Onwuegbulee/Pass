'use client'

import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ChangeBadge, Panel } from '@/components/dashboard/panel'

export function OpsPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description: string
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-subtle">
            {eyebrow}
          </p>
        )}
        <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-balance md:text-[28px]">
          {title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground text-pretty">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export interface KpiCardItem {
  id: string
  label: string
  value: string
  hint?: string
  change?: number
  accent?: 'lime' | 'success' | 'warning' | 'error' | 'neutral'
  icon?: LucideIcon
}

export function KpiGrid({
  items,
  columns = 4,
}: {
  items: KpiCardItem[]
  columns?: 3 | 4 | 5 | 6 | 7 | 8
}) {
  const gridCols =
    columns === 3
      ? 'sm:grid-cols-3'
      : columns === 5
        ? 'sm:grid-cols-2 lg:grid-cols-5'
        : columns === 6
          ? 'sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6'
          : columns === 7
            ? 'sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7'
            : columns === 8
              ? 'sm:grid-cols-2 md:grid-cols-4'
              : 'sm:grid-cols-2 xl:grid-cols-4'

  return (
    <div className={cn('grid gap-3', gridCols)}>
      {items.map((item) => {
        const Icon = item.icon
        return (
          <Panel key={item.id} className="flex flex-col justify-between gap-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">{item.label}</span>
              {Icon && (
                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-tonal',
                    item.accent === 'lime' && 'border-brand/40 bg-lime/20 text-brand-ink',
                    item.accent === 'error' && 'border-error/30 bg-error/10 text-error',
                    item.accent === 'warning' && 'border-warning/30 bg-warning/10 text-warning',
                    item.accent === 'success' && 'border-success/30 bg-success/10 text-success',
                  )}
                >
                  <Icon className="size-3.5" strokeWidth={1.75} />
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-display text-[22px] font-extrabold leading-none tracking-tight tabular">
                {item.value}
              </span>
              {typeof item.change === 'number' && <ChangeBadge change={item.change} />}
            </div>
            {item.hint && <p className="text-[11px] text-subtle">{item.hint}</p>}
          </Panel>
        )
      })}
    </div>
  )
}

export function SearchField({
  value,
  onChange,
  placeholder = 'Search…',
  id,
  className,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  id?: string
  className?: string
}) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-lg border border-border bg-tonal pl-8 pr-8 text-[13px] text-foreground outline-none transition-colors placeholder:text-subtle focus:border-brand/60 focus:bg-surface [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  )
}

export function FilterSelect({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  className?: string
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        'h-9 rounded-lg border border-border bg-surface px-3 text-[13px] font-medium text-foreground outline-none transition-colors hover:bg-tonal focus:border-brand/60',
        className,
      )}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  )
}

export function SectionTabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: { id: T; label: string; badge?: number | string }[]
  value: T
  onChange: (id: T) => void
  className?: string
}) {
  return (
    <div
      role="tablist"
      className={cn('scrollbar-thin flex items-center gap-1 overflow-x-auto border-b border-border pb-px', className)}
    >
      {tabs.map((tab) => {
        const active = tab.id === value
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              'relative flex h-10 shrink-0 items-center gap-2 px-3.5 text-[13px] font-medium transition-colors',
              active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular',
                  active ? 'bg-lime text-on-lime' : 'bg-tonal text-muted-foreground',
                )}
              >
                {tab.badge}
              </span>
            )}
            {active && (
              <span
                aria-hidden="true"
                className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-brand"
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

export function DataTablePagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const current = Math.min(page, pages - 1)
  return (
    <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-muted-foreground">
      <span className="tabular">
        {total === 0
          ? '0 results'
          : `${current * pageSize + 1}–${Math.min(total, (current + 1) * pageSize)} of ${total}`}
      </span>
      <div className="flex items-center gap-1.5">
        <span className="mr-1 hidden tabular sm:inline">
          Page {current + 1} of {pages}
        </span>
        <button
          type="button"
          disabled={current === 0}
          onClick={() => onPageChange(current - 1)}
          className="flex size-7 items-center justify-center rounded-md border border-border hover:bg-tonal disabled:opacity-30"
        >
          <ChevronLeft className="size-4" />
          <span className="sr-only">Previous page</span>
        </button>
        <button
          type="button"
          disabled={current >= pages - 1}
          onClick={() => onPageChange(current + 1)}
          className="flex size-7 items-center justify-center rounded-md bg-lime text-on-lime hover:bg-lime/85 disabled:bg-transparent disabled:text-muted-foreground disabled:opacity-30"
        >
          <ChevronRight className="size-4" />
          <span className="sr-only">Next page</span>
        </button>
      </div>
    </div>
  )
}

export function DetailKv({
  label,
  value,
  mono,
}: {
  label: string
  value: ReactNode
  mono?: boolean
}) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl border border-border bg-tonal/60 px-3.5 py-2.5">
      <dt className="text-[11px] font-medium text-subtle">{label}</dt>
      <dd className={cn('text-[13px] font-medium text-foreground', mono && 'font-mono text-xs')}>
        {value}
      </dd>
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <span className="flex size-11 items-center justify-center rounded-xl border border-border bg-tonal text-muted-foreground">
        <Icon className="size-5" strokeWidth={1.75} />
      </span>
      <div className="max-w-sm">
        <p className="font-display text-sm font-bold text-foreground">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  )
}

export function FormField({
  label,
  required,
  error,
  hint,
  children,
}: {
  label: string
  required?: boolean
  error?: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium text-foreground">
        {label}
        {required && <span className="ml-0.5 text-error">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-[11px] font-medium text-error">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-subtle">{hint}</p>
      ) : null}
    </div>
  )
}

export const fieldInputClass =
  'h-9 w-full rounded-lg border border-input bg-tonal px-3 text-[13px] text-foreground outline-none transition-colors placeholder:text-subtle focus:border-brand/60 focus:bg-surface'

export const fieldTextareaClass =
  'w-full rounded-lg border border-input bg-tonal px-3 py-2 text-[13px] text-foreground outline-none transition-colors placeholder:text-subtle focus:border-brand/60 focus:bg-surface'

/**
 * Deterministic visual QR credential preview derived solely from the opaque credentialToken.
 * Contains zero personally identifiable information (PII).
 */
export function QrCredentialMatrix({
  credentialToken,
  size = 136,
}: {
  credentialToken: string
  size?: number
}) {
  const cells = 21
  let hash = 2166136261
  for (let i = 0; i < credentialToken.length; i++) {
    hash ^= credentialToken.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }

  const isFinder = (r: number, c: number) => {
    const inBox = (br: number, bc: number) => r >= br && r < br + 7 && c >= bc && c < bc + 7
    const borderOrCenter = (br: number, bc: number) => {
      const dr = r - br
      const dc = c - bc
      if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true
      if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true
      return false
    }
    if (inBox(0, 0)) return borderOrCenter(0, 0)
    if (inBox(0, cells - 7)) return borderOrCenter(0, cells - 7)
    if (inBox(cells - 7, 0)) return borderOrCenter(cells - 7, 0)
    return null
  }

  const rects: { x: number; y: number }[] = []
  let seed = hash >>> 0
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const finder = isFinder(r, c)
      if (finder !== null) {
        if (finder) rects.push({ x: c, y: r })
        continue
      }
      if ((r < 8 && c === 7) || (c < 8 && r === 7) || (r < 8 && c === cells - 8) || (r === 7 && c >= cells - 8) || (r === cells - 8 && c < 8) || (c === 7 && r >= cells - 8)) {
        continue
      }
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      if ((seed >>> 24) % 100 < 48) {
        rects.push({ x: c, y: r })
      }
    }
  }

  return (
    <div className="inline-flex flex-col items-center rounded-xl border border-border bg-white p-3 text-[#14171C]">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${cells} ${cells}`}
        role="img"
        aria-label={`Encrypted QR ticket credential ${credentialToken}`}
        shapeRendering="crispEdges"
      >
        <rect width={cells} height={cells} fill="#FFFFFF" />
        {rects.map((cell, idx) => (
          <rect key={idx} x={cell.x} y={cell.y} width={1} height={1} fill="#14171C" />
        ))}
      </svg>
      <span className="mt-2 font-mono text-[10px] font-semibold tracking-wider text-[#5A606B]">
        {credentialToken}
      </span>
    </div>
  )
}
