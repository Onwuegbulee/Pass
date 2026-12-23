'use client'

import { useState } from 'react'
import { Bell } from 'lucide-react'
import { cn } from '@/lib/utils'
import { notifications as seed } from '@/lib/data'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

export function NotificationsMenu() {
  const [items, setItems] = useState(seed)
  const unread = items.filter((n) => n.unread).length

  return (
    <Popover>
      <PopoverTrigger
        className="relative flex size-9 items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-tonal hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
      >
        <Bell className="size-[18px]" strokeWidth={1.75} />
        {unread > 0 && (
          <span className="absolute right-2 top-2 size-2 rounded-full bg-lime ring-2 ring-background" />
        )}
        <span className="sr-only">
          Notifications{unread ? `, ${unread} unread` : ''}
        </span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[340px] gap-0 p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="font-display text-sm font-bold">Notifications</p>
          <button
            type="button"
            disabled={unread === 0}
            onClick={() => setItems((prev) => prev.map((n) => ({ ...n, unread: false })))}
            className="text-xs text-muted-foreground hover:text-foreground disabled:opacity-40"
          >
            Mark all as read
          </button>
        </div>
        <ul className="max-h-80 overflow-y-auto p-1.5">
          {items.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => prev.map((p) => (p.id === n.id ? { ...p, unread: false } : p)))
                }
                className="flex w-full gap-3 rounded-md px-2.5 py-2.5 text-left hover:bg-tonal"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-1.5 size-1.5 shrink-0 rounded-full',
                    n.unread ? 'bg-lime' : 'bg-transparent',
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span
                      className={cn(
                        'truncate text-[13px]',
                        n.unread ? 'font-medium text-foreground' : 'text-muted-foreground',
                      )}
                    >
                      {n.title}
                    </span>
                    <span className="shrink-0 text-[11px] text-subtle">{n.time}</span>
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                    {n.body}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
