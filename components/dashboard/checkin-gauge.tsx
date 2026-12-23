import { formatNumber } from '@/lib/format'

export function CheckinGauge({ checkedIn, issued }: { checkedIn: number; issued: number }) {
  const pct = issued > 0 ? Math.round((checkedIn / issued) * 1000) / 10 : 0
  const arc = 'M 16 104 A 88 88 0 0 1 200 104'

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full max-w-[216px]">
        <svg viewBox="0 0 216 112" className="w-full" role="img" aria-label={`${pct}% of issued tickets checked in`}>
          <defs>
            <pattern id="gauge-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" fill="var(--tonal)" />
              <line x1="0" y1="0" x2="0" y2="6" stroke="var(--chart-3)" strokeWidth="1.5" />
            </pattern>
          </defs>
          <path d={arc} fill="none" stroke="url(#gauge-hatch)" strokeWidth="20" pathLength={100} />
          <path
            d={arc}
            fill="none"
            stroke="var(--lime)"
            strokeWidth="20"
            pathLength={100}
            strokeDasharray={`${pct} 100`}
            className="transition-[stroke-dasharray] duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
          <span className="font-display text-[28px] font-extrabold leading-none tracking-tight tabular">
            {pct}%
          </span>
          <span className="mt-1 text-[11px] text-muted-foreground">checked in</span>
        </div>
      </div>
      <dl className="mt-4 grid w-full grid-cols-2 gap-3 text-xs">
        <div className="flex flex-col gap-1">
          <dt className="flex items-center gap-1.5 text-muted-foreground">
            <span className="size-2 rounded-[2px] bg-lime" /> Checked in
          </dt>
          <dd className="font-display text-sm font-bold tabular">{formatNumber(checkedIn)}</dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="flex items-center gap-1.5 text-muted-foreground">
            <span className="bg-hatch size-2 rounded-[2px] bg-tonal" /> Yet to arrive
          </dt>
          <dd className="font-display text-sm font-bold tabular">
            {formatNumber(Math.max(0, issued - checkedIn))}
          </dd>
        </div>
      </dl>
    </div>
  )
}
