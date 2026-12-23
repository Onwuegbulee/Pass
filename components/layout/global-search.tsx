'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, CornerDownLeft, ReceiptText, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { allNavItems } from '@/lib/navigation'
import { events, transactions } from '@/lib/data'

interface Result {
  id: string
  label: string
  meta: string
  kind: 'Page' | 'Event' | 'Transaction'
  navId: string
}

const index: Result[] = [
  ...allNavItems.map((n) => ({
    id: `nav-${n.id}`,
    label: n.label,
    meta: n.group,
    kind: 'Page' as const,
    navId: n.id,
  })),
  ...events.map((e) => ({
    id: `event-${e.id}`,
    label: e.title,
    meta: `${e.date} · ${e.venue}`,
    kind: 'Event' as const,
    navId: 'events',
  })),
  ...transactions.map((t) => ({
    id: `txn-${t.reference}`,
    label: t.reference,
    meta: `${t.buyer} · ${t.event}`,
    kind: 'Transaction' as const,
    navId: 'orders',
  })),
]

export function GlobalSearch({ onNavigate }: { onNavigate: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return index.filter((r) => r.kind === 'Page').slice(0, 5)
    return index
      .filter((r) => r.label.toLowerCase().includes(q) || r.meta.toLowerCase().includes(q))
      .slice(0, 8)
  }, [query])

  function choose(r: Result) {
    onNavigate(r.navId)
    setQuery('')
    setOpen(false)
    inputRef.current?.blur()
  }

  return (
    <div className="relative w-full max-w-md">
      <label htmlFor="global-search" className="sr-only">
        Search PASS
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <input
        ref={inputRef}
        id="global-search"
        type="search"
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls="global-search-results"
        placeholder="Search events, orders, organisers…"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setHighlight(0)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setHighlight((h) => Math.min(h + 1, results.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setHighlight((h) => Math.max(h - 1, 0))
          } else if (e.key === 'Enter') {
            if (e.nativeEvent.isComposing || e.keyCode === 229) return
            const r = results[highlight]
            if (r) choose(r)
          } else if (e.key === 'Escape') {
            setOpen(false)
            inputRef.current?.blur()
          }
        }}
        className="h-9 w-full rounded-lg border border-border bg-surface pl-9 pr-14 text-[13px] text-foreground placeholder:text-subtle outline-none transition-colors focus:border-brand/60 focus:bg-surface [&::-webkit-search-cancel-button]:hidden"
      />
      <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 items-center gap-0.5 rounded border border-border bg-tonal px-1.5 py-0.5 font-sans text-[11px] text-muted-foreground sm:flex">
        <span className="text-xs">⌘</span>K
      </kbd>

      {open && (
        <div
          id="global-search-results"
          role="listbox"
          className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-lg border border-border bg-popover p-1.5 shadow-pop"
        >
          <p className="px-2 pb-1 pt-1 text-[11px] font-medium uppercase tracking-[0.12em] text-subtle">
            {query ? `${results.length} results` : 'Jump to'}
          </p>
          {results.length === 0 ? (
            <p className="px-2 py-6 text-center text-[13px] text-muted-foreground">
              No matches for &ldquo;{query}&rdquo;
            </p>
          ) : (
            <ul>
              {results.map((r, i) => {
                const Icon =
                  r.kind === 'Event'
                    ? CalendarDays
                    : r.kind === 'Transaction'
                      ? ReceiptText
                      : (allNavItems.find((n) => n.id === r.navId)?.icon ?? Search)
                return (
                  <li key={r.id} role="option" aria-selected={i === highlight}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setHighlight(i)}
                      onClick={() => choose(r)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-md px-2 py-2 text-left',
                        i === highlight ? 'bg-tonal' : 'hover:bg-tonal',
                      )}
                    >
                      <Icon className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] text-foreground">{r.label}</span>
                        <span className="block truncate text-xs text-muted-foreground">{r.meta}</span>
                      </span>
                      <span className="text-[11px] text-subtle">{r.kind}</span>
                      {i === highlight && (
                        <CornerDownLeft className="size-3.5 text-muted-foreground" />
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
