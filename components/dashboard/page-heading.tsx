'use client'

import { useState } from 'react'
import { CalendarDays, Check, ChevronDown, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { currentUser, periodLabels, TODAY } from '@/lib/data'
import type { ReportingPeriod } from '@/lib/types'
import { MiniCalendar } from './mini-calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

const control =
  'inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-[13px] font-medium text-foreground outline-none transition-colors hover:bg-tonal focus-visible:ring-2 focus-visible:ring-ring/60'

export function PageHeading({
  period,
  onPeriodChange,
  onRefresh,
}: {
  period: ReportingPeriod
  onPeriodChange: (p: ReportingPeriod) => void
  onRefresh: () => void
}) {
  const [date, setDate] = useState(TODAY)
  const [dateOpen, setDateOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [updatedAt, setUpdatedAt] = useState('14:20')

  function refresh() {
    setRefreshing(true)
    setTimeout(() => {
      setRefreshing(false)
      const now = new Date()
      setUpdatedAt(
        now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }),
      )
      onRefresh()
      toast.success('Command centre refreshed', { description: 'All figures are up to date.' })
    }, 900)
  }

  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-lime/60" />
            <span className="relative inline-flex size-2 rounded-full bg-lime" />
          </span>
          Live · Last updated {updatedAt} WAT
        </p>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-balance md:text-[28px]">
          Good afternoon, {currentUser.firstName}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground text-pretty">
          {"Here's what is happening across PASS today."}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Popover open={dateOpen} onOpenChange={setDateOpen}>
          <PopoverTrigger className={control}>
            <CalendarDays className="size-4 text-muted-foreground" strokeWidth={1.75} />
            <span className="tabular">
              {date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-4">
            <MiniCalendar
              selected={date}
              max={TODAY}
              onSelect={(d) => {
                setDate(d)
                setDateOpen(false)
              }}
            />
          </PopoverContent>
        </Popover>

        <DropdownMenu>
          <DropdownMenuTrigger className={control}>
            {periodLabels[period].label}
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            {(Object.keys(periodLabels) as ReportingPeriod[]).map((p) => (
              <DropdownMenuItem key={p} onClick={() => onPeriodChange(p)}>
                {periodLabels[p].label}
                {p === period && <Check className="ml-auto size-4 text-brand-ink" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          onClick={refresh}
          disabled={refreshing}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-lime px-3.5 text-[13px] font-semibold text-on-lime outline-none transition-colors hover:bg-lime/85 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-80"
        >
          <RefreshCw className={cn('size-4', refreshing && 'animate-spin')} strokeWidth={2} />
          {refreshing ? 'Refreshing' : 'Refresh'}
        </button>
      </div>
    </div>
  )
}
