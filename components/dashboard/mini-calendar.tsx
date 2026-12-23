'use client'

import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

export function MiniCalendar({
  selected,
  onSelect,
  max,
}: {
  selected: Date
  onSelect: (d: Date) => void
  max: Date
}) {
  const [view, setView] = useState(new Date(selected.getFullYear(), selected.getMonth(), 1))
  const year = view.getFullYear()
  const month = view.getMonth()
  const offset = (new Date(year, month, 1).getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: (Date | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ]
  const atMax = year === max.getFullYear() && month === max.getMonth()

  return (
    <div className="w-[264px]">
      <div className="mb-3 flex items-center justify-between">
        <p className="font-display text-sm font-bold">
          {view.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
        </p>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setView(new Date(year, month - 1, 1))}
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-tonal hover:text-foreground"
          >
            <ChevronLeft className="size-4" />
            <span className="sr-only">Previous month</span>
          </button>
          <button
            type="button"
            disabled={atMax}
            onClick={() => setView(new Date(year, month + 1, 1))}
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-tonal hover:text-foreground disabled:opacity-30"
          >
            <ChevronRight className="size-4" />
            <span className="sr-only">Next month</span>
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {WEEKDAYS.map((d) => (
          <span key={d} className="pb-1 text-[11px] font-medium text-subtle">
            {d}
          </span>
        ))}
        {cells.map((date, i) =>
          date ? (
            <button
              key={i}
              type="button"
              disabled={date > max}
              onClick={() => onSelect(date)}
              aria-pressed={sameDay(date, selected)}
              className={cn(
                'mx-auto flex size-8 items-center justify-center rounded-md text-[13px] tabular transition-colors disabled:opacity-25',
                sameDay(date, selected)
                  ? 'bg-lime font-semibold text-on-lime'
                  : sameDay(date, max)
                    ? 'text-brand-ink hover:bg-tonal'
                    : 'text-foreground/90 hover:bg-tonal',
              )}
            >
              {date.getDate()}
            </button>
          ) : (
            <span key={i} />
          ),
        )}
      </div>
    </div>
  )
}
