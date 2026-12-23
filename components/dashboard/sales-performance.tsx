'use client'

import { useMemo, useState } from 'react'
import { ChartSpline } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent'
import { cn } from '@/lib/utils'
import { aggregateWeekly, salesSeries, ticketTiers } from '@/lib/data'
import { formatNaira, formatNumber } from '@/lib/format'
import type { SalesPoint } from '@/lib/types'
import { ChangeBadge, HatchedBar, Panel, PanelHeader } from './panel'

const RANGES = [
  { id: '7d', label: '7D', days: 7 },
  { id: '30d', label: '30D', days: 30 },
  { id: '90d', label: '90D', days: 90 },
] as const

type RangeId = (typeof RANGES)[number]['id']

function ChartTooltip({ active, payload }: TooltipContentProps<ValueType, NameType>) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload as SalesPoint
  const change = p.previousRevenue ? ((p.revenue - p.previousRevenue) / p.previousRevenue) * 100 : 0
  return (
    <div className="min-w-[180px] rounded-xl border border-border bg-popover px-3.5 py-3 shadow-pop">
      <p className="text-[11px] text-muted-foreground">{p.label}</p>
      <div className="mt-1.5 flex items-center justify-between gap-3">
        <p className="font-display text-lg font-extrabold tabular">{formatNaira(p.revenue)}</p>
        <ChangeBadge change={change} />
      </div>
      <dl className="mt-2 flex flex-col gap-1 border-t border-border pt-2 text-[11px]">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Tickets</dt>
          <dd className="tabular">{formatNumber(p.tickets)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Previous period</dt>
          <dd className="tabular">{formatNaira(p.previousRevenue)}</dd>
        </div>
      </dl>
    </div>
  )
}

export function SalesPerformance() {
  const [range, setRange] = useState<RangeId>('30d')

  const data = useMemo(() => {
    const days = RANGES.find((r) => r.id === range)!.days
    const slice = salesSeries.slice(-days)
    return days === 90 ? aggregateWeekly(slice) : slice
  }, [range])

  const totals = useMemo(() => {
    const revenue = data.reduce((s, p) => s + p.revenue, 0)
    const previous = data.reduce((s, p) => s + p.previousRevenue, 0)
    const tickets = data.reduce((s, p) => s + p.tickets, 0)
    const peak = data.reduce((a, b) => (b.revenue > a.revenue ? b : a), data[0])
    return { revenue, tickets, change: ((revenue - previous) / previous) * 100, peak }
  }, [data])

  return (
    <Panel aria-labelledby="sales-heading">
      <PanelHeader
        id="sales-heading"
        icon={ChartSpline}
        title="Sales Performance"
        description="Gross ticket revenue against the previous period"
        actions={
          <div role="tablist" aria-label="Date range" className="flex rounded-lg border border-border bg-tonal p-0.5">
            {RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                role="tab"
                aria-selected={range === r.id}
                onClick={() => setRange(r.id)}
                className={cn(
                  'h-7 rounded-md px-3 text-xs font-semibold transition-colors',
                  range === r.id
                    ? 'bg-lime text-on-lime'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
            <div>
              <p className="text-xs text-muted-foreground">Revenue in range</p>
              <p className="mt-1 flex items-center gap-2">
                <span className="font-display text-2xl font-extrabold tracking-tight tabular">
                  {formatNaira(totals.revenue)}
                </span>
                <ChangeBadge change={totals.change} />
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Tickets</p>
              <p className="mt-1 font-display text-lg font-bold tabular">{formatNumber(totals.tickets)}</p>
            </div>
            <div className="hidden sm:block">
              <p className="text-xs text-muted-foreground">Best {range === '90d' ? 'week' : 'day'}</p>
              <p className="mt-1 font-display text-lg font-bold tabular">{totals.peak.label}</p>
            </div>
            <div className="ml-auto flex items-center gap-4 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-3 rounded bg-lime" /> Current
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0 w-3 border-t border-dashed border-muted-foreground" /> Previous
              </span>
            </div>
          </div>

          <div className="mt-5 h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="sales-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.24} />
                    <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.7} strokeDasharray="3 4" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                  tickMargin={10}
                  minTickGap={24}
                  tickFormatter={(v: string) => v.replace('Wk of ', '')}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={52}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                  tickFormatter={(v: number) => formatNaira(v, { compact: true })}
                />
                <Tooltip
                  content={ChartTooltip}
                  cursor={{ stroke: 'var(--brand)', strokeOpacity: 0.5, strokeDasharray: '3 3' }}
                />
                <Area
                  type="monotone"
                  dataKey="previousRevenue"
                  stroke="var(--chart-3)"
                  strokeWidth={1.25}
                  strokeDasharray="4 4"
                  fill="none"
                  dot={false}
                  activeDot={false}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="var(--brand)"
                  strokeWidth={2}
                  fill="url(#sales-fill)"
                  dot={false}
                  activeDot={{ r: 4, fill: 'var(--surface)', stroke: 'var(--brand)', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-border pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div>
            <h3 className="font-display text-sm font-bold">Ticket category mix</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">Share of tickets issued this month</p>
          </div>
          <ul className="flex flex-col gap-4">
            {ticketTiers.map((t) => (
              <li key={t.name} className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'h-3 w-0.5 rounded-full',
                        t.tone === 'lime' && 'bg-lime',
                        t.tone === 'neutral' && 'bg-foreground/80',
                        t.tone === 'muted' && 'bg-muted-foreground/70',
                      )}
                    />
                    {t.name}
                  </span>
                  <span className="text-xs text-muted-foreground tabular">
                    <span className="font-semibold text-foreground">{t.share}%</span> ·{' '}
                    {formatNumber(t.tickets)}
                  </span>
                </div>
                <HatchedBar value={t.share} tone={t.tone} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Panel>
  )
}
