import { cn } from '@/lib/utils'

export function PassMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn('size-8 shrink-0', className)}
    >
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <path
        d="M10 8h7.5a6 6 0 0 1 0 12H14v4h-4V8Zm4 4v4h3.5a2 2 0 0 0 0-4H14Z"
        className="fill-primary-foreground"
      />
      <circle cx="23" cy="24" r="2" className="fill-primary-foreground" />
    </svg>
  )
}

export function PassLogo({
  collapsed = false,
  subtitle = 'Command',
}: {
  collapsed?: boolean
  subtitle?: string
}) {
  return (
    <div className="flex items-center gap-3">
      <PassMark />
      {!collapsed && (
        <div className="flex flex-col leading-none">
          <span className="font-display text-base font-extrabold tracking-tight text-foreground">
            PASS
          </span>
          <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            {subtitle}
          </span>
        </div>
      )}
      <span className="sr-only">PASS {subtitle}</span>
    </div>
  )
}
