'use client'

import { useMemo, useState } from 'react'
import {
  AlertOctagon,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Flag,
  ShieldAlert,
  Wrench,
} from 'lucide-react'
import { toast } from 'sonner'
import { usePassOps } from '@/components/providers/pass-ops-provider'
import { HatchedBar, Panel, PanelHeader, StatusPill, type StatusTone } from '@/components/dashboard/panel'
import {
  DetailKv,
  FilterSelect,
  FormField,
  KpiGrid,
  OpsPageHeader,
  SearchField,
  fieldInputClass,
} from '@/components/ops/ops-primitives'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { downloadCsv } from '@/lib/export'
import { formatNumber } from '@/lib/format'
import type { EventReadinessRecord, ReadinessChecklistItem, ReadinessItemStatus } from '@/lib/ops-types'
import { cn } from '@/lib/utils'

const CATEGORIES: ReadinessChecklistItem['category'][] = [
  'Organiser verification',
  'Event setup',
  'Ticketing',
  'Payments',
  'Gate operations',
  'Support and communication',
]

const ITEM_STATUSES: ReadinessItemStatus[] = [
  'Not started',
  'In progress',
  'Completed',
  'Needs attention',
  'Blocked',
]

function itemTone(status: ReadinessItemStatus): StatusTone {
  switch (status) {
    case 'Completed':
      return 'success'
    case 'In progress':
      return 'info'
    case 'Needs attention':
      return 'warning'
    case 'Blocked':
      return 'error'
    case 'Not started':
      return 'neutral'
  }
}

function computeReadinessSummary(rec: EventReadinessRecord) {
  const total = rec.items.length
  const completed = rec.items.filter((i) => i.status === 'Completed').length
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0
  const blockers = rec.items.filter((i) => (i.criticalBlocker || i.status === 'Blocked') && i.status !== 'Completed')
  const attention = rec.items.filter((i) => i.status === 'Needs attention')

  const salesCategoriesDone = rec.items
    .filter((i) => ['Organiser verification', 'Event setup', 'Ticketing', 'Payments'].includes(i.category))
    .every((i) => i.status === 'Completed')

  // Critical blocker rule: high percentage NEVER hides unresolved critical blockers
  let overallStatus: 'Blocked' | 'Needs Attention' | 'Ready for Event Day' | 'Ready for Sales' | 'Incomplete Setup'
  if (blockers.length > 0) {
    overallStatus = 'Blocked'
  } else if (attention.length > 0) {
    overallStatus = 'Needs Attention'
  } else if (completed === total) {
    overallStatus = 'Ready for Event Day'
  } else if (salesCategoriesDone) {
    overallStatus = 'Ready for Sales'
  } else {
    overallStatus = 'Incomplete Setup'
  }

  return { pct, completed, total, blockers, attention, overallStatus }
}

function overallTone(status: ReturnType<typeof computeReadinessSummary>['overallStatus']): StatusTone {
  switch (status) {
    case 'Ready for Event Day':
      return 'lime'
    case 'Ready for Sales':
      return 'success'
    case 'Needs Attention':
    case 'Incomplete Setup':
      return 'warning'
    case 'Blocked':
      return 'error'
  }
}

export function ReadinessModule() {
  const { readiness, setReadiness, appendAuditLog } = usePassOps()

  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null)
  const [onlyOutstanding, setOnlyOutstanding] = useState(false)
  const [noteInput, setNoteInput] = useState('')
  const [summaryOpen, setSummaryOpen] = useState(false)

  const enriched = useMemo(
    () => readiness.map((r) => ({ record: r, meta: computeReadinessSummary(r) })),
    [readiness],
  )

  const kpis = useMemo(() => {
    const reqAttention = enriched.filter((e) => e.meta.overallStatus === 'Needs Attention' || e.meta.overallStatus === 'Blocked').length
    const readySales = enriched.filter((e) => e.meta.overallStatus === 'Ready for Sales' || e.meta.overallStatus === 'Ready for Event Day').length
    const readyDay = enriched.filter((e) => e.meta.overallStatus === 'Ready for Event Day').length
    const incomplete = enriched.filter((e) => e.meta.overallStatus === 'Incomplete Setup').length
    const withBlockers = enriched.filter((e) => e.meta.blockers.length > 0).length

    return [
      { id: 'att', label: 'Requiring attention', value: formatNumber(reqAttention), accent: 'warning' as const, icon: ShieldAlert },
      { id: 'sales', label: 'Ready for sales', value: formatNumber(readySales), accent: 'success' as const, icon: CheckCircle2 },
      { id: 'day', label: 'Ready for event day', value: formatNumber(readyDay), accent: 'lime' as const, icon: ClipboardCheck },
      { id: 'inc', label: 'Incomplete setup', value: formatNumber(incomplete), icon: Wrench },
      { id: 'blk', label: 'With critical blockers', value: formatNumber(withBlockers), accent: 'error' as const, icon: AlertOctagon },
    ]
  }, [enriched])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return enriched.filter(({ record, meta }) => {
      if (statusFilter !== 'All' && meta.overallStatus !== statusFilter) return false
      if (!q) return true
      return (
        record.eventTitle.toLowerCase().includes(q) ||
        record.organiserName.toLowerCase().includes(q) ||
        record.assignedOfficer.toLowerCase().includes(q)
      )
    })
  }, [enriched, query, statusFilter])

  const activeEntry = useMemo(
    () => enriched.find((e) => e.record.eventId === selectedEventId) ?? null,
    [enriched, selectedEventId],
  )

  function updateItem(eventId: string, itemId: string, patch: Partial<ReadinessChecklistItem>) {
    setReadiness((prev) =>
      prev.map((rec) =>
        rec.eventId === eventId
          ? {
              ...rec,
              lastUpdated: 'Just now',
              items: rec.items.map((it) =>
                it.id === itemId
                  ? {
                      ...it,
                      ...patch,
                      verifiedAt: patch.status === 'Completed' ? 'Just now' : it.verifiedAt,
                    }
                  : it,
              ),
            }
          : rec,
      ),
    )
  }

  function assignOfficer(eventId: string, officer: string) {
    setReadiness((prev) =>
      prev.map((rec) =>
        rec.eventId === eventId ? { ...rec, assignedOfficer: officer, lastUpdated: 'Just now' } : rec,
      ),
    )
    toast.success(`Readiness owner set to ${officer}`)
  }

  function addNote(e: React.FormEvent) {
    e.preventDefault()
    if (!activeEntry || !noteInput.trim()) return
    const body = noteInput.trim()
    setReadiness((prev) =>
      prev.map((rec) =>
        rec.eventId === activeEntry.record.eventId
          ? {
              ...rec,
              lastUpdated: 'Just now',
              notes: [{ id: `rn-${Date.now()}`, author: 'Daniel Onwuegbule', createdAt: 'Just now', body }, ...rec.notes],
            }
          : rec,
      ),
    )
    setNoteInput('')
    toast.success('Readiness note added')
  }

  if (activeEntry) {
    const { record, meta } = activeEntry

    return (
      <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-6 md:px-6 md:py-8 xl:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedEventId(null)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-[13px] font-medium hover:bg-tonal"
          >
            <ArrowLeft className="size-4" />
            All Events Readiness
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyOutstanding((v) => !v)}
              className={cn(
                'inline-flex h-9 items-center rounded-lg border px-3 text-xs font-semibold transition-colors',
                onlyOutstanding ? 'border-brand bg-lime/20 text-brand-ink' : 'border-border bg-surface hover:bg-tonal',
              )}
            >
              {onlyOutstanding ? 'Showing Outstanding Only' : 'View Outstanding Items'}
            </button>
            <button
              type="button"
              onClick={() => setSummaryOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime hover:bg-lime/85"
            >
              <ClipboardCheck className="size-3.5" /> Generate readiness summary
            </button>
          </div>
        </div>

        <Panel className="p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill tone={overallTone(meta.overallStatus)} dot>{meta.overallStatus}</StatusPill>
                {meta.blockers.length > 0 && (
                  <StatusPill tone="error">
                    {meta.blockers.length} Critical Blocker(s)
                  </StatusPill>
                )}
              </div>
              <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight">{record.eventTitle}</h1>
              <p className="mt-1 text-xs text-muted-foreground">
                {record.organiserName} · Event Date: {record.eventDate} · Sales Status: {record.salesStatus}
              </p>
            </div>
            <div className="w-full max-w-xs">
              <div className="mb-1.5 flex items-baseline justify-between text-xs">
                <span className="text-muted-foreground">Checklist completion</span>
                <span className="font-display text-base font-extrabold tabular">
                  {meta.pct}% ({meta.completed}/{meta.total})
                </span>
              </div>
              <HatchedBar value={meta.pct} tone={meta.blockers.length > 0 ? 'neutral' : 'lime'} />
              <div className="mt-3">
                <FormField label="Assigned Readiness Owner">
                  <select
                    value={record.assignedOfficer}
                    onChange={(e) => assignOfficer(record.eventId, e.target.value)}
                    className={fieldInputClass}
                  >
                    <option>Tobi Alabi</option>
                    <option>Amaka Obi</option>
                    <option>Ruth Ekpo</option>
                    <option>Daniel Onwuegbule</option>
                  </select>
                </FormField>
              </div>
            </div>
          </div>

          {meta.blockers.length > 0 && (
            <div className="mt-4 rounded-xl border border-error/40 bg-error/10 px-4 py-3 text-xs text-error">
              <strong className="font-semibold">Critical Blocker Override:</strong> Even at {meta.pct}% checklist progress, this event cannot be labelled fully ready until {meta.blockers.length} critical blocker(s) are resolved.
            </div>
          )}
        </Panel>

        {/* 6 Checklist Categories */}
        <div className="grid gap-4 lg:grid-cols-2">
          {CATEGORIES.map((category) => {
            const items = record.items.filter(
              (i) => i.category === category && (!onlyOutstanding || i.status !== 'Completed'),
            )
            const catAll = record.items.filter((i) => i.category === category)
            const catDone = catAll.filter((i) => i.status === 'Completed').length
            return (
              <Panel key={category} className="p-5">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <h2 className="font-display text-sm font-bold">{category}</h2>
                  <span className="text-xs font-semibold tabular text-muted-foreground">
                    {catDone} / {catAll.length}
                  </span>
                </div>
                <ul className="mt-3 flex flex-col gap-2.5">
                  {items.length === 0 ? (
                    <li className="text-xs text-success">All items completed in this category.</li>
                  ) : (
                    items.map((item) => (
                      <li
                        key={item.id}
                        className={cn(
                          'rounded-xl border p-3 text-xs',
                          item.criticalBlocker && item.status !== 'Completed'
                            ? 'border-error/40 bg-error/5'
                            : 'border-border bg-tonal/40',
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={item.status === 'Completed'}
                              onChange={(e) => {
                                const next: ReadinessItemStatus = e.target.checked ? 'Completed' : 'In progress'
                                updateItem(record.eventId, item.id, { status: next })
                                appendAuditLog({
                                  actor: 'Daniel Onwuegbule',
                                  role: 'Operations Manager',
                                  action: `Marked "${item.label}" ${next}`,
                                  actionType: 'Update',
                                  module: 'Event Readiness',
                                  relatedRecord: record.eventTitle,
                                  relatedEvent: record.eventTitle,
                                  ipOrDevice: 'PASS Ops Web',
                                  outcome: 'Success',
                                  context: `Category: ${category}`,
                                })
                              }}
                              aria-label={item.label}
                              className="size-4 accent-[#C8F53C]"
                            />
                            <span className={cn('font-medium', item.status === 'Completed' ? 'text-muted-foreground line-through' : 'text-foreground')}>
                              {item.label}
                            </span>
                            {item.criticalBlocker && item.status !== 'Completed' && (
                              <StatusPill tone="error">Blocker</StatusPill>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <select
                              aria-label={`Status for ${item.label}`}
                              value={item.status}
                              onChange={(e) =>
                                updateItem(record.eventId, item.id, {
                                  status: e.target.value as ReadinessItemStatus,
                                  criticalBlocker: e.target.value === 'Blocked' ? true : item.criticalBlocker,
                                })
                              }
                              className="h-7 rounded-md border border-border bg-surface px-2 text-[11px] font-medium"
                            >
                              {ITEM_STATUSES.map((s) => (
                                <option key={s} value={s}>{s}</option>
                              ))}
                            </select>
                            <button
                              type="button"
                              title="Flag critical blocker"
                              onClick={() =>
                                updateItem(record.eventId, item.id, {
                                  criticalBlocker: !item.criticalBlocker,
                                  status: !item.criticalBlocker ? 'Blocked' : 'Needs attention',
                                })
                              }
                              className={cn(
                                'flex size-7 items-center justify-center rounded-md border border-border',
                                item.criticalBlocker ? 'bg-error/15 text-error' : 'text-muted-foreground hover:text-foreground',
                              )}
                            >
                              <Flag className="size-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="mt-1.5 flex flex-wrap justify-between gap-2 text-[11px] text-subtle">
                          <span>Owner: {item.owner}</span>
                          <span>
                            <StatusPill tone={itemTone(item.status)}>{item.status}</StatusPill>
                            {item.verifiedAt && <span className="ml-2">Verified {item.verifiedAt}</span>}
                          </span>
                        </div>
                        {item.note && <p className="mt-1.5 text-[11px] text-error">{item.note}</p>}
                      </li>
                    ))
                  )}
                </ul>
              </Panel>
            )
          })}
        </div>

        {/* Readiness Notes */}
        <Panel className="p-5">
          <h2 className="font-display text-sm font-bold">Internal Readiness Notes</h2>
          <form onSubmit={addNote} className="mt-3 flex gap-2">
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Record verification note or escalation update…"
              className={fieldInputClass}
            />
            <button type="submit" className="h-9 shrink-0 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">
              Add note
            </button>
          </form>
          <ul className="mt-3 flex flex-col gap-2 text-xs">
            {record.notes.map((n) => (
              <li key={n.id} className="rounded-lg border border-border bg-tonal/50 px-3 py-2">
                {n.body} <span className="text-subtle">· {n.author} ({n.createdAt})</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Dialog open={summaryOpen} onOpenChange={setSummaryOpen}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>Event Readiness Summary</DialogTitle>
              <DialogDescription>{record.eventTitle} · {record.eventDate}</DialogDescription>
            </DialogHeader>
            <DialogBody className="flex flex-col gap-3">
              <dl className="grid gap-3 sm:grid-cols-2">
                <DetailKv label="Overall Verdict" value={meta.overallStatus} />
                <DetailKv label="Completion Score" value={`${meta.pct}% (${meta.completed}/${meta.total})`} />
                <DetailKv label="Unresolved Blockers" value={meta.blockers.length} />
                <DetailKv label="Operations Owner" value={record.assignedOfficer} />
              </dl>
              <div className="rounded-xl border border-border bg-tonal/50 p-3.5 text-xs">
                <p className="font-semibold text-foreground">Outstanding Items ({meta.total - meta.completed})</p>
                <ul className="mt-2 flex flex-col gap-1 text-muted-foreground">
                  {record.items
                    .filter((i) => i.status !== 'Completed')
                    .map((i) => (
                      <li key={i.id}>• [{i.category}] {i.label} — {i.status}</li>
                    ))}
                </ul>
              </div>
            </DialogBody>
            <DialogFooter>
              <button
                type="button"
                onClick={() => {
                  downloadCsv(
                    `readiness-${record.eventId}.csv`,
                    ['Category', 'Checklist Item', 'Status', 'Critical Blocker', 'Owner', 'Verified At'],
                    record.items.map((i) => [
                      i.category,
                      i.label,
                      i.status,
                      i.criticalBlocker ? 'Yes' : 'No',
                      i.owner,
                      i.verifiedAt ?? '—',
                    ]),
                  )
                  toast.success('Readiness checklist exported')
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime"
              >
                <Download className="size-3.5" /> Export Checklist CSV
              </button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-6 md:px-6 md:py-8 xl:px-8">
      <OpsPageHeader
        eyebrow="Event Operations · Pre-Launch Control"
        title="Event Readiness"
        description="Operational sign-off workspace ensuring every event passes verification, payment, and gate readiness checks before launch."
      />

      <KpiGrid items={kpis} columns={5} />

      <Panel>
        <PanelHeader
          icon={ClipboardCheck}
          title="Event Readiness Directory"
          description="Select an event to inspect its 6-stage operational checklist"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SearchField value={query} onChange={setQuery} placeholder="Event, organiser, officer…" className="w-56" />
              <FilterSelect
                label="Readiness status"
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: 'All', label: 'All readiness states' },
                  { value: 'Ready for Event Day', label: 'Ready for Event Day' },
                  { value: 'Ready for Sales', label: 'Ready for Sales' },
                  { value: 'Needs Attention', label: 'Needs Attention' },
                  { value: 'Incomplete Setup', label: 'Incomplete Setup' },
                  { value: 'Blocked', label: 'Blocked' },
                ]}
              />
            </div>
          }
        />

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-[13px]">
            <thead>
              <tr className="border-y border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                <th className="px-5 py-2.5 font-medium">Event</th>
                <th className="px-3 py-2.5 font-medium">Organiser</th>
                <th className="px-3 py-2.5 font-medium">Event Date</th>
                <th className="px-3 py-2.5 font-medium">Sales Status</th>
                <th className="px-3 py-2.5 font-medium">Readiness Progress</th>
                <th className="px-3 py-2.5 font-medium">Critical Blockers</th>
                <th className="px-3 py-2.5 font-medium">Ops Officer</th>
                <th className="px-3 py-2.5 font-medium">Updated</th>
                <th className="px-5 py-2.5 font-medium">Overall Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(({ record, meta }) => (
                <tr
                  key={record.eventId}
                  onClick={() => setSelectedEventId(record.eventId)}
                  className="cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-tonal"
                >
                  <td className="px-5 py-3 font-medium text-foreground">{record.eventTitle}</td>
                  <td className="px-3 py-3 text-muted-foreground">{record.organiserName}</td>
                  <td className="px-3 py-3 whitespace-nowrap text-xs text-muted-foreground tabular">{record.eventDate}</td>
                  <td className="px-3 py-3"><StatusPill tone="neutral">{record.salesStatus}</StatusPill></td>
                  <td className="w-48 px-3 py-3">
                    <div className="flex items-center gap-2">
                      <HatchedBar value={meta.pct} tone={meta.blockers.length > 0 ? 'neutral' : 'lime'} />
                      <span className="w-9 text-right text-xs font-bold tabular">{meta.pct}%</span>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    {meta.blockers.length > 0 ? (
                      <StatusPill tone="error">{meta.blockers.length} blocker(s)</StatusPill>
                    ) : (
                      <span className="text-xs text-subtle">None</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-xs text-foreground">{record.assignedOfficer}</td>
                  <td className="px-3 py-3 whitespace-nowrap text-xs text-subtle">{record.lastUpdated}</td>
                  <td className="px-5 py-3">
                    <StatusPill tone={overallTone(meta.overallStatus)} dot>{meta.overallStatus}</StatusPill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}
