import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Panel({
  children,
  className,
  ...props
}: { children: ReactNode; className?: string } & React.ComponentProps<'section'>) {
  return (
    <section
      className={cn('rounded-2xl border border-border bg-surface shadow-soft', className)}
      {...props}
    >
      {children}
    </section>
  )
}

export function PanelHeader({
  icon: Icon,
  title,
  description,
  actions,
  id,
  className,
}: {
  icon?: LucideIcon
  title: string
  description?: ReactNode
  actions?: ReactNode
  id?: string
  className?: string
}) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3 px-5 pt-5', className)}>
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-tonal text-foreground">
            <Icon className="size-4" strokeWidth={1.75} />
          </span>
        )}
        <div className="min-w-0">
          <h2 id={id} className="font-display text-[15px] font-bold tracking-tight text-foreground">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

export function ChangeBadge({ change, className }: { change: number; className?: string }) {
  const positive = change >= 0
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular',
        positive ? 'bg-lime/20 text-brand-ink dark:bg-lime/12' : 'bg-error/10 text-error dark:bg-error/15',
        className,
      )}
    >
      {positive ? '+' : ''}
      {change.toFixed(1)}%
    </span>
  )
}

export type BarTone = 'lime' | 'neutral' | 'muted'

export const toneFill: Record<BarTone, string> = {
  lime: 'bg-lime',
  neutral: 'bg-foreground/85',
  muted: 'bg-chart-3',
}

export function HatchedBar({
  value,
  tone = 'lime',
  className,
}: {
  value: number
  tone?: BarTone
  className?: string
}) {
  return (
    <div
      role="presentation"
      className={cn('bg-hatch relative h-2.5 w-full overflow-hidden rounded-[3px] bg-tonal', className)}
    >
      <div
        className={cn(
          'absolute inset-y-0 left-0 rounded-[3px] transition-[width] duration-700 ease-out',
          toneFill[tone],
          tone === 'lime' && 'ring-1 ring-inset ring-brand/30 dark:ring-0',
        )}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  )
}

/** Semantic status pill used across tables and lists. */
export type StatusTone = 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'lime'

const statusTone: Record<StatusTone, string> = {
  success: 'bg-success/10 text-success dark:bg-success/15',
  warning: 'bg-warning/10 text-warning dark:bg-warning/15',
  error: 'bg-error/10 text-error dark:bg-error/15',
  info: 'bg-info/10 text-info dark:bg-info/15',
  neutral: 'bg-tonal text-muted-foreground ring-1 ring-inset ring-border',
  lime: 'bg-lime text-on-lime',
}

export function StatusPill({
  tone,
  children,
  dot,
  className,
}: {
  tone: StatusTone
  children: ReactNode
  dot?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold',
        statusTone[tone],
        className,
      )}
    >
      {dot && <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}
