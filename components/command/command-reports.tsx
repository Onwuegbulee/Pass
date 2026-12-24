'use client'

import { useState } from 'react'
import { BarChart3, Download, Printer } from 'lucide-react'
import { toast } from 'sonner'
import { Panel, PanelHeader } from '@/components/dashboard/panel'
import { FilterSelect, OpsPageHeader } from '@/components/ops/ops-primitives'
import { downloadCsv, triggerPrintableReport } from '@/lib/export'
import { formatNaira, formatNumber } from '@/lib/format'
import { useCommand } from './command-provider'

const CATEGORIES = [
  'Platform performance',
  'Event performance',
  'Ticket sales',
  'Revenue',
  'Transactions',
  'Refunds',
  'Settlements',
  'Attendees',
  'Check-ins',
  'Operations activity',
]

export function CommandReports() {
  const { data } = useCommand()
  const [category, setCategory] = useState(CATEGORIES[0])
  const [eventFilter, setEventFilter] = useState('All')

  if (!data) return null

  const targetEvents = eventFilter === 'All' ? data.events : data.events.filter((e) => e.id === eventFilter)

  const headers = ['Event ID', 'Event', 'Status', 'Tickets Sold', 'Capacity', 'Gross Revenue (NGN)']
  const rows = targetEvents.map((ev) => {
    const tiers = data.ticketTypes.filter((t) => t.eventId === ev.id)
    const sold = tiers.reduce((s, t) => s + t.sold, 0)
    const rev = tiers.reduce((s, t) => s + t.sold * t.priceNgn, 0)
    return [ev.eventCode, ev.name, ev.status, formatNumber(sold), formatNumber(ev.capacity), formatNaira(rev)]
  })

  return (
    <div className="flex flex-col gap-5">
      <OpsPageHeader
        eyebrow="PASS Command · Database-Driven Analytics"
        title="Reports & Analytics"
        description="Live reporting computed directly from PASS Command database records."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                downloadCsv(`pass-report-${category.toLowerCase().replace(/\s+/g, '-')}.csv`, headers, rows)
                toast.success('CSV exported')
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
            >
              <Download className="size-3.5" /> CSV / Excel
            </button>
            <button
              type="button"
              onClick={() => {
                triggerPrintableReport(category, `PASS Command Report · Scope: ${eventFilter}`, headers, rows)
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime"
            >
              <Printer className="size-3.5" /> Print / PDF
            </button>
          </div>
        }
      />

      <Panel className="p-4">
        <div className="flex flex-wrap gap-2">
          <FilterSelect label="Report category" value={category} onChange={setCategory} options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
          <FilterSelect label="Event filter" value={eventFilter} onChange={setEventFilter} options={[{ value: 'All', label: 'All events' }, ...data.events.map((e) => ({ value: e.id, label: e.name }))]} />
        </div>
      </Panel>

      <Panel>
        <PanelHeader icon={BarChart3} title={category} description={`${rows.length} record(s) computed live`} />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-y border-border text-[11px] uppercase tracking-wider text-subtle">
                {headers.map((h) => <th key={h} className="px-5 py-2.5">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-b border-border last:border-0">
                  {r.map((cell, ci) => <td key={ci} className="px-5 py-3 tabular">{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}
