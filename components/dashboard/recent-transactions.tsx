'use client'

import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, ReceiptText, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { transactions } from '@/lib/data'
import { formatNaira } from '@/lib/format'
import type { TransactionStatus } from '@/lib/types'
import { Panel, PanelHeader } from './panel'

const PAGE_SIZE = 6
const FILTERS: ('All' | TransactionStatus)[] = ['All', 'Successful', 'Pending', 'Failed', 'Refunded']

const statusStyle: Record<TransactionStatus, string> = {
  Successful: 'bg-success/10 text-success dark:bg-success/15',
  Pending: 'bg-warning/10 text-warning dark:bg-warning/15',
  Failed: 'bg-error/10 text-error dark:bg-error/15',
  Refunded: 'bg-tonal text-muted-foreground ring-1 ring-inset ring-border',
}

export function RecentTransactions() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return transactions.filter(
      (t) =>
        (filter === 'All' || t.status === filter) &&
        (!q ||
          t.reference.toLowerCase().includes(q) ||
          t.buyer.toLowerCase().includes(q) ||
          t.event.toLowerCase().includes(q)),
    )
  }, [filter, query])

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pages - 1)
  const rows = filtered.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE)

  return (
    <Panel aria-labelledby="txn-heading" className="flex min-w-0 flex-col">
      <PanelHeader
        id="txn-heading"
        icon={ReceiptText}
        title="Recent Transactions"
        description="Ticket purchases across all events"
        actions={
          <div className="relative">
            <label htmlFor="txn-search" className="sr-only">
              Search transactions
            </label>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              id="txn-search"
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setPage(0)
              }}
              placeholder="Reference, buyer…"
              className="h-8 w-44 rounded-lg border border-border bg-tonal pl-8 pr-2 text-xs text-foreground outline-none placeholder:text-subtle focus:border-brand/60"
            />
          </div>
        }
      />

      <div role="tablist" aria-label="Filter by status" className="flex gap-1 overflow-x-auto px-5 pt-4">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            onClick={() => {
              setFilter(f)
              setPage(0)
            }}
            className={cn(
              'h-7 shrink-0 rounded-full px-3 text-xs font-medium transition-colors',
              filter === f
                ? 'bg-foreground text-background'
                : 'text-muted-foreground hover:bg-tonal hover:text-foreground',
            )}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-[13px]">
          <thead>
            <tr className="border-b border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
              <th scope="col" className="px-5 py-2.5 font-medium">Reference</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Buyer</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Event</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Amount</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Method</th>
              <th scope="col" className="px-5 py-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-[13px] text-muted-foreground">
                  No transactions match your filters.
                </td>
              </tr>
            ) : (
              rows.map((t) => (
                <tr key={t.reference} className="border-b border-border transition-colors last:border-0 hover:bg-tonal">
                  <td className="px-5 py-3">
                    <span className="font-mono text-xs text-foreground">{t.reference}</span>
                    <span className="mt-0.5 block text-[11px] text-subtle">{t.date}</span>
                  </td>
                  <td className="px-3 py-3">
                    <span className="block font-medium">{t.buyer}</span>
                    <span className="block text-xs text-muted-foreground">{t.email}</span>
                  </td>
                  <td className="max-w-[200px] px-3 py-3">
                    <span className="block truncate text-muted-foreground">{t.event}</span>
                  </td>
                  <td className="px-3 py-3 text-right font-display font-bold tabular">
                    {t.amount === 0 ? 'Free' : formatNaira(t.amount)}
                  </td>
                  <td className="px-3 py-3 text-muted-foreground">{t.method}</td>
                  <td className="px-5 py-3">
                    <span className={cn('inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold', statusStyle[t.status])}>
                      {t.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-border px-5 py-3 text-xs text-muted-foreground">
        <span className="tabular">
          {filtered.length === 0
            ? '0 results'
            : `${current * PAGE_SIZE + 1}–${Math.min(filtered.length, (current + 1) * PAGE_SIZE)} of ${filtered.length}`}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
            className="flex size-7 items-center justify-center rounded-md border border-border hover:bg-tonal disabled:opacity-30"
          >
            <ChevronLeft className="size-4" />
            <span className="sr-only">Previous page</span>
          </button>
          <button
            type="button"
            disabled={current >= pages - 1}
            onClick={() => setPage(current + 1)}
            className="flex size-7 items-center justify-center rounded-md bg-lime text-on-lime hover:bg-lime/85 disabled:bg-transparent disabled:text-muted-foreground disabled:opacity-30"
          >
            <ChevronRight className="size-4" />
            <span className="sr-only">Next page</span>
          </button>
        </div>
      </div>
    </Panel>
  )
}
