import { ArrowUpRight, Gauge } from 'lucide-react'
import { formatNaira, formatNumber } from '@/lib/format'
import type { Metric } from '@/lib/types'
import { ChangeBadge, Panel } from './panel'
import { CheckinGauge } from './checkin-gauge'

function Sparkline({ values, className }: { values: number[]; className?: string }) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const points = values
    .map((v, i) => `${(i / (values.length - 1)) * 100},${28 - ((v - min) / range) * 24}`)
    .join(' ')
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true" className={className}>
      <polyline points={`0,32 ${points} 100,32`} fill="var(--chart-1)" fillOpacity="0.12" stroke="none" />
      <polyline
        points={points}
        fill="none"
        stroke="var(--brand)"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function display(m: Metric) {
  return m.format === 'naira' ? formatNaira(m.value) : formatNumber(m.value)
}

export function MetricOverview({ metrics, comparison }: { metrics: Metric[]; comparison: string }) {
  const [gross, ...rest] = metrics
  const checkins = metrics.find((m) => m.id === 'checkins')!
  const tickets = metrics.find((m) => m.id === 'tickets')!
  const secondary = rest.filter((m) => m.id !== 'checkins')

  return (
    <div className="grid gap-4 xl:grid-cols-12">
      <Panel className="flex flex-col justify-between gap-6 p-5 md:flex-row xl:col-span-9">
        <div className="flex min-w-0 flex-col justify-between gap-6 md:w-[42%] md:border-r md:border-border md:pr-6">
          <div>
            <p className="text-[13px] font-medium text-muted-foreground">{gross.label}</p>
            <div className="mt-3 flex items-center gap-3">
              <p className="font-display text-[34px] font-extrabold leading-none tracking-tight tabular md:text-[40px]">
                {display(gross)}
              </p>
              <span className="flex size-7 items-center justify-center rounded-full border border-border text-muted-foreground">
                <ArrowUpRight className="size-3.5" />
              </span>
            </div>
            <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
              <ChangeBadge change={gross.change} /> {comparison}
            </p>
          </div>
          <Sparkline values={gross.trend} className="h-14 w-full" />
        </div>

        <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-6">
          {secondary.map((m) => (
            <div key={m.id} className="flex flex-col gap-2 border-t border-border pt-4 first:border-t-0 [&:nth-child(2)]:border-t-0 md:first:pt-0 md:[&:nth-child(2)]:pt-0">
              <dt className="text-[13px] text-muted-foreground">{m.label}</dt>
              <dd className="flex flex-col gap-1.5">
                <span className="flex items-baseline gap-2">
                  <span className="font-display text-[22px] font-bold leading-none tracking-tight tabular">
                    {display(m)}
                  </span>
                  <ChangeBadge change={m.change} />
                </span>
                <span className="text-xs text-subtle">{m.hint ?? comparison}</span>
              </dd>
            </div>
          ))}
        </dl>
      </Panel>

      <Panel className="p-5 xl:col-span-3">
        <div className="mb-4 flex items-center justify-between">
          <p className="flex items-center gap-2 text-[13px] font-medium text-muted-foreground">
            <Gauge className="size-4" strokeWidth={1.75} /> Checked-in Attendees
          </p>
          <ChangeBadge change={checkins.change} />
        </div>
        <CheckinGauge checkedIn={checkins.value} issued={tickets.value} />
      </Panel>
    </div>
  )
}
