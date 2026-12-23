'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { ArrowUpRight, CalendarDays, MapPin, Ticket } from 'lucide-react'
import { usePassOps } from '@/components/providers/pass-ops-provider'
import { cn } from '@/lib/utils'
import { events } from '@/lib/data'
import { formatNaira, formatNumber } from '@/lib/format'
import type { PassEvent } from '@/lib/types'
import { HatchedBar, Panel, PanelHeader } from './panel'

function EventCard({ event, onInspect }: { event: PassEvent; onInspect: (id: string) => void }) {
  const pct = Math.round((event.ticketsSold / event.capacity) * 100)
  const live = event.status === 'Live'
  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-border bg-tonal transition-colors hover:border-border">
      <div className="relative aspect-[16/10] overflow-hidden">
        <Image
          src={event.poster}
          alt={`${event.title} poster`}
          fill
          sizes="(min-width: 1280px) 22vw, (min-width: 640px) 45vw, 90vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
          <span className="rounded-md bg-surface/90 px-2 py-0.5 text-[11px] font-medium text-foreground backdrop-blur">
            {event.category}
          </span>
          <span
            className={cn(
              'flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold backdrop-blur',
              live ? 'bg-lime text-on-lime' : 'bg-surface/90 text-foreground',
            )}
          >
            {live && <span className="size-1.5 rounded-full bg-on-lime" />}
            {event.status}
          </span>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="font-display text-[15px] font-bold leading-snug tracking-tight text-balance">
            {event.title}
          </h3>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <MapPin className="size-3.5 shrink-0" strokeWidth={1.75} />
            <span className="truncate">{event.venue}, Port Harcourt</span>
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDays className="size-3.5 shrink-0" strokeWidth={1.75} />
            {event.date}
          </p>
        </div>

        <div className="mt-auto flex flex-col gap-2">
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-muted-foreground">
              <span className="font-display text-sm font-bold text-foreground tabular">
                {formatNumber(event.ticketsSold)}
              </span>{' '}
              / {formatNumber(event.capacity)} sold
            </span>
            <span className="font-semibold tabular">{pct}%</span>
          </div>
          <HatchedBar value={pct} tone={pct >= 75 ? 'lime' : 'neutral'} />
        </div>

        <div className="flex items-center justify-between border-t border-border pt-3">
          <div>
            <p className="text-[11px] text-subtle">Revenue</p>
            <p className="font-display text-sm font-bold tabular">
              {event.revenue === null ? 'Free entry' : formatNaira(event.revenue)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onInspect(event.id)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-xs font-semibold transition-colors hover:border-lime hover:bg-lime hover:text-on-lime"
          >
            View details
            <ArrowUpRight className="size-3.5" />
          </button>
        </div>
      </div>
    </article>
  )
}

export function LiveEvents() {
  const router = useRouter()
  const { setIntent } = usePassOps()

  function inspectEvent(id: string) {
    setIntent({ eventId: id })
    router.push('/events')
  }

  return (
    <Panel aria-labelledby="events-heading">
      <PanelHeader
        id="events-heading"
        icon={Ticket}
        title="Live & Upcoming Events"
        description={`${events.filter((e) => e.status === 'Live').length} on sale now · ${events.length} in the next 90 days`}
        actions={
          <button
            type="button"
            onClick={() => router.push('/events')}
            className="text-xs font-semibold text-brand-ink hover:underline"
          >
            View all events
          </button>
        }
      />
      <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
        {events.map((e) => (
          <EventCard key={e.id} event={e} onInspect={inspectEvent} />
        ))}
      </div>
    </Panel>
  )
}
