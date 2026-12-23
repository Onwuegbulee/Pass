'use client'

import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flame,
  LifeBuoy,
  Lock,
  MessageSquare,
  Paperclip,
  Plus,
  RefreshCw,
  Send,
  UserPlus,
} from 'lucide-react'
import { toast } from 'sonner'
import { usePassOps } from '@/components/providers/pass-ops-provider'
import { Panel, PanelHeader, StatusPill, type StatusTone } from '@/components/dashboard/panel'
import {
  DataTablePagination,
  DetailKv,
  EmptyState,
  FilterSelect,
  FormField,
  KpiGrid,
  OpsPageHeader,
  SearchField,
  SectionTabs,
  fieldInputClass,
  fieldTextareaClass,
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
import { formatNumber } from '@/lib/format'
import type { SupportCase, SupportCategory, SupportPriority, SupportStatus } from '@/lib/ops-types'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 7

const SUPPORT_CATEGORIES: SupportCategory[] = [
  'Organiser onboarding',
  'Event setup',
  'Ticket purchase',
  'Payment issue',
  'Ticket delivery',
  'Refund request',
  'Duplicate ticket',
  'Scanner issue',
  'Gate access',
  'Event-day incident',
  'General enquiry',
]

function priorityTone(p: SupportPriority): StatusTone {
  switch (p) {
    case 'Critical':
    case 'High':
      return 'error'
    case 'Medium':
      return 'warning'
    case 'Low':
      return 'neutral'
  }
}

function caseStatusTone(s: SupportStatus): StatusTone {
  switch (s) {
    case 'Open':
      return 'info'
    case 'In progress':
      return 'lime'
    case 'Awaiting response':
      return 'warning'
    case 'Resolved':
      return 'success'
  }
}

export function SupportModule() {
  const { supportCases, setSupportCases, events, appendAuditLog } = usePassOps()

  const [viewTab, setViewTab] = useState<'cases' | 'incidents'>('cases')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [priorityFilter, setPriorityFilter] = useState('All')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [sortBy, setSortBy] = useState<'updatedAt' | 'priority'>('updatedAt')
  const [page, setPage] = useState(0)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [replyMode, setReplyMode] = useState<'staff' | 'internal'>('staff')
  const [messageText, setMessageText] = useState('')
  const [linkOrderInput, setLinkOrderInput] = useState('')
  const [linkTicketInput, setLinkTicketInput] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [newCase, setNewCase] = useState({
    subject: '',
    description: '',
    requesterName: '',
    requesterEmail: '',
    requesterType: 'Attendee' as SupportCase['requesterType'],
    category: 'Ticket purchase' as SupportCategory,
    priority: 'Medium' as SupportPriority,
    relatedEventId: events[0]?.id ?? '',
    relatedOrderRef: '',
    relatedTicketRef: '',
    isEventDayIncident: false,
    attachments: [] as string[],
  })

  const selected = useMemo(
    () => supportCases.find((c) => c.id === selectedId) ?? null,
    [supportCases, selectedId],
  )

  const kpis = useMemo(() => {
    const open = supportCases.filter((c) => c.status === 'Open').length
    const unassigned = supportCases.filter((c) => !c.assignedStaff).length
    const inProg = supportCases.filter((c) => c.status === 'In progress').length
    const awaiting = supportCases.filter((c) => c.status === 'Awaiting response').length
    const resolved = supportCases.filter((c) => c.status === 'Resolved').length
    const highIncidents = supportCases.filter(
      (c) => (c.isEventDayIncident || c.priority === 'High' || c.priority === 'Critical') && c.status !== 'Resolved',
    ).length

    return [
      { id: 'total', label: 'Total cases', value: formatNumber(supportCases.length), icon: LifeBuoy },
      { id: 'open', label: 'Open', value: formatNumber(open), accent: 'warning' as const, icon: Clock },
      { id: 'unassigned', label: 'Unassigned', value: formatNumber(unassigned), icon: UserPlus },
      { id: 'prog', label: 'In progress', value: formatNumber(inProg), accent: 'lime' as const, icon: MessageSquare },
      { id: 'await', label: 'Awaiting response', value: formatNumber(awaiting), icon: Clock },
      { id: 'res', label: 'Resolved', value: formatNumber(resolved), accent: 'success' as const, icon: CheckCircle2 },
      { id: 'inc', label: 'High-priority incidents', value: formatNumber(highIncidents), accent: 'error' as const, icon: Flame },
    ]
  }, [supportCases])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const base = supportCases.filter((c) => {
      if (viewTab === 'incidents' && !c.isEventDayIncident && c.priority !== 'Critical') return false
      if (statusFilter !== 'All' && c.status !== statusFilter) return false
      if (priorityFilter !== 'All' && c.priority !== priorityFilter) return false
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false
      if (!q) return true
      return (
        c.reference.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.requesterName.toLowerCase().includes(q) ||
        (c.relatedEventTitle ?? '').toLowerCase().includes(q)
      )
    })

    const rank: Record<SupportPriority, number> = { Critical: 4, High: 3, Medium: 2, Low: 1 }
    if (sortBy === 'priority') {
      return [...base].sort((a, b) => rank[b.priority] - rank[a.priority])
    }
    return base
  }, [supportCases, viewTab, query, statusFilter, priorityFilter, categoryFilter, sortBy])

  const paged = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)

  function createSupportCase(e: React.FormEvent) {
    e.preventDefault()
    if (!newCase.subject.trim() || !newCase.requesterName.trim()) {
      toast.error('Subject and requester name are required')
      return
    }
    const ev = events.find((e) => e.id === newCase.relatedEventId)
    const created: SupportCase = {
      id: `sup-${Date.now()}`,
      reference: `CASE-2026-${815 + supportCases.length}`,
      subject: newCase.subject.trim(),
      description: newCase.description.trim() || newCase.subject.trim(),
      requesterName: newCase.requesterName.trim(),
      requesterEmail: newCase.requesterEmail.trim() || 'support@pass.ng',
      requesterType: newCase.requesterType,
      relatedEventId: ev?.id,
      relatedEventTitle: ev?.title,
      relatedOrderRef: newCase.relatedOrderRef.trim() || undefined,
      relatedTicketRef: newCase.relatedTicketRef.trim() || undefined,
      category: newCase.category,
      priority: newCase.priority,
      assignedStaff: 'Daniel Onwuegbule',
      createdAt: 'Just now',
      updatedAt: 'Just now',
      status: 'Open',
      isEventDayIncident: newCase.isEventDayIncident || newCase.category === 'Event-day incident',
      severity: newCase.priority === 'Critical' ? 'SEV-1' : newCase.priority === 'High' ? 'SEV-2' : undefined,
      attachments: newCase.attachments,
      messages: [
        { id: `m-${Date.now()}`, author: newCase.requesterName.trim(), kind: 'requester', time: 'Just now', body: newCase.description.trim() || newCase.subject.trim() },
      ],
    }
    setSupportCases((prev) => [created, ...prev])
    appendAuditLog({
      actor: 'Daniel Onwuegbule',
      role: 'Operations Manager',
      action: `Created support case ${created.reference}`,
      actionType: 'Create',
      module: 'Support',
      relatedRecord: created.reference,
      relatedEvent: ev?.title,
      ipOrDevice: 'PASS Ops Web',
      outcome: 'Success',
      context: `Category: ${created.category}, Priority: ${created.priority}`,
    })
    toast.success('Support case created', { description: created.reference })
    setCreateOpen(false)
    setSelectedId(created.id)
  }

  function updateCase(id: string, patch: Partial<SupportCase>, toastMsg?: string) {
    setSupportCases((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: 'Just now' } : c)),
    )
    if (toastMsg) toast.success(toastMsg)
  }

  function sendMessage(e: React.FormEvent) {
    e.preventDefault()
    if (!selected || !messageText.trim()) return
    const msg = {
      id: `msg-${Date.now()}`,
      author: 'Daniel Onwuegbule',
      kind: replyMode,
      time: 'Just now',
      body: messageText.trim(),
    }
    setSupportCases((prev) =>
      prev.map((c) =>
        c.id === selected.id
          ? {
              ...c,
              updatedAt: 'Just now',
              status: replyMode === 'staff' && c.status === 'Open' ? 'Awaiting response' : c.status,
              messages: [...c.messages, msg],
            }
          : c,
      ),
    )
    setMessageText('')
    toast.success(replyMode === 'internal' ? 'Internal note added' : 'Response recorded for requester')
  }

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-6 md:px-6 md:py-8 xl:px-8">
      <OpsPageHeader
        eyebrow="Event Operations · Triage & Incidents"
        title="Support & Incidents"
        description="Coordinate buyer enquiries, organiser escalations, and real-time event-day gate incidents."
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-lime px-3.5 text-[13px] font-semibold text-on-lime hover:bg-lime/85"
          >
            <Plus className="size-4" />
            Create support case
          </button>
        }
      />

      <KpiGrid items={kpis} columns={7} />

      <Panel>
        <div className="px-5 pt-2">
          <SectionTabs
            value={viewTab}
            onChange={(t) => {
              setViewTab(t)
              setPage(0)
            }}
            tabs={[
              { id: 'cases', label: 'All Support Cases', badge: supportCases.length },
              {
                id: 'incidents',
                label: 'Event-Day Incidents',
                badge: supportCases.filter((c) => c.isEventDayIncident || c.priority === 'Critical').length,
              },
            ]}
          />
        </div>

        <PanelHeader
          icon={viewTab === 'incidents' ? Flame : LifeBuoy}
          title={viewTab === 'incidents' ? 'Event-Day Incident Command' : 'Support Case Queue'}
          description={
            viewTab === 'incidents'
              ? 'Dedicated operational tracker for high-severity live gate, scanner, and crowd incidents.'
              : `${filtered.length} cases`
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SearchField
                value={query}
                onChange={(v) => {
                  setQuery(v)
                  setPage(0)
                }}
                placeholder="Case ref, subject, requester…"
                className="w-56"
              />
              <FilterSelect
                label="Category"
                value={categoryFilter}
                onChange={(v) => {
                  setCategoryFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All categories' },
                  ...SUPPORT_CATEGORIES.map((c) => ({ value: c, label: c })),
                ]}
              />
              <FilterSelect
                label="Priority"
                value={priorityFilter}
                onChange={(v) => {
                  setPriorityFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All priorities' },
                  { value: 'Critical', label: 'Critical' },
                  { value: 'High', label: 'High' },
                  { value: 'Medium', label: 'Medium' },
                  { value: 'Low', label: 'Low' },
                ]}
              />
              <FilterSelect
                label="Status"
                value={statusFilter}
                onChange={(v) => {
                  setStatusFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All statuses' },
                  { value: 'Open', label: 'Open' },
                  { value: 'In progress', label: 'In progress' },
                  { value: 'Awaiting response', label: 'Awaiting response' },
                  { value: 'Resolved', label: 'Resolved' },
                ]}
              />
              <FilterSelect
                label="Sort"
                value={sortBy}
                onChange={(v) => setSortBy(v as 'updatedAt' | 'priority')}
                options={[
                  { value: 'updatedAt', label: 'Sort: Recently updated' },
                  { value: 'priority', label: 'Sort: Highest priority' },
                ]}
              />
            </div>
          }
        />

        <div className="mt-4 overflow-x-auto">
          {paged.length === 0 ? (
            <EmptyState icon={LifeBuoy} title="No support cases found" description="Adjust filters to view cases." />
          ) : (
            <table className="w-full min-w-[1080px] text-left text-[13px]">
              <thead>
                <tr className="border-y border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                  <th className="px-5 py-2.5 font-medium">Reference</th>
                  <th className="px-3 py-2.5 font-medium">Subject</th>
                  <th className="px-3 py-2.5 font-medium">Requester</th>
                  <th className="px-3 py-2.5 font-medium">Related Event</th>
                  <th className="px-3 py-2.5 font-medium">Category</th>
                  <th className="px-3 py-2.5 font-medium">Priority</th>
                  <th className="px-3 py-2.5 font-medium">Assigned Staff</th>
                  <th className="px-3 py-2.5 font-medium">Updated</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={cn(
                      'cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-tonal',
                      c.isEventDayIncident && c.status !== 'Resolved' && 'bg-error/[0.03]',
                    )}
                  >
                    <td className="px-5 py-3">
                      <span className="font-mono text-xs text-foreground">{c.reference}</span>
                      {c.isEventDayIncident && (
                        <span className="mt-1 block text-[10px] font-bold uppercase tracking-wider text-error">
                          {c.severity ?? 'INCIDENT'}
                        </span>
                      )}
                    </td>
                    <td className="max-w-[240px] px-3 py-3 font-medium text-foreground">
                      <span className="line-clamp-2">{c.subject}</span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="block text-foreground">{c.requesterName}</span>
                      <span className="block text-[11px] text-subtle">{c.requesterType}</span>
                    </td>
                    <td className="max-w-[180px] truncate px-3 py-3 text-muted-foreground">
                      {c.relatedEventTitle ?? 'Platform-wide'}
                    </td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">{c.category}</td>
                    <td className="px-3 py-3">
                      <StatusPill tone={priorityTone(c.priority)} dot>{c.priority}</StatusPill>
                    </td>
                    <td className="px-3 py-3 text-xs">{c.assignedStaff ?? <span className="text-warning">Unassigned</span>}</td>
                    <td className="px-3 py-3 whitespace-nowrap text-xs text-subtle">{c.updatedAt}</td>
                    <td className="px-5 py-3">
                      <StatusPill tone={caseStatusTone(c.status)}>{c.status}</StatusPill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <DataTablePagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
      </Panel>

      {/* Case Details Drawer */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelectedId(null)}>
        <DialogContent variant="drawer">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-subtle">{selected.reference}</span>
                  <StatusPill tone={priorityTone(selected.priority)} dot>{selected.priority}</StatusPill>
                  <StatusPill tone={caseStatusTone(selected.status)}>{selected.status}</StatusPill>
                  {selected.isEventDayIncident && (
                    <StatusPill tone="error">Event-Day Incident {selected.severity ?? ''}</StatusPill>
                  )}
                </div>
                <DialogTitle className="mt-2">{selected.subject}</DialogTitle>
                <DialogDescription>
                  {selected.requesterName} ({selected.requesterType}) · Created {selected.createdAt}
                </DialogDescription>
              </DialogHeader>

              <DialogBody className="flex flex-col gap-5">
                <p className="rounded-xl border border-border bg-tonal/50 p-3.5 text-xs leading-relaxed text-foreground">
                  {selected.description}
                </p>

                <div className="grid gap-3 sm:grid-cols-3">
                  <FormField label="Assigned Officer">
                    <select
                      value={selected.assignedStaff ?? ''}
                      onChange={(e) =>
                        updateCase(selected.id, { assignedStaff: e.target.value || null }, 'Case assignee updated')
                      }
                      className={fieldInputClass}
                    >
                      <option value="">Unassigned</option>
                      <option>Daniel Onwuegbule</option>
                      <option>Amaka Obi</option>
                      <option>Tobi Alabi</option>
                      <option>Chinedu Eze</option>
                      <option>Ruth Ekpo</option>
                    </select>
                  </FormField>
                  <FormField label="Priority">
                    <select
                      value={selected.priority}
                      onChange={(e) =>
                        updateCase(selected.id, { priority: e.target.value as SupportPriority }, 'Priority updated')
                      }
                      className={fieldInputClass}
                    >
                      <option>Low</option>
                      <option>Medium</option>
                      <option>High</option>
                      <option>Critical</option>
                    </select>
                  </FormField>
                  <FormField label="Status">
                    <select
                      value={selected.status}
                      onChange={(e) =>
                        updateCase(selected.id, { status: e.target.value as SupportStatus }, 'Status updated')
                      }
                      className={fieldInputClass}
                    >
                      <option>Open</option>
                      <option>In progress</option>
                      <option>Awaiting response</option>
                      <option>Resolved</option>
                    </select>
                  </FormField>
                </div>

                {/* Linked Records */}
                <div className="rounded-xl border border-border p-3.5 text-xs">
                  <p className="font-semibold text-foreground">Linked Records</p>
                  <dl className="mt-2 grid gap-2 sm:grid-cols-3">
                    <DetailKv label="Event" value={selected.relatedEventTitle ?? 'Not linked'} />
                    <DetailKv label="Order Ref" value={selected.relatedOrderRef ?? '—'} mono />
                    <DetailKv label="Ticket Ref" value={selected.relatedTicketRef ?? '—'} mono />
                  </dl>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={linkOrderInput}
                      onChange={(e) => setLinkOrderInput(e.target.value)}
                      placeholder="Link order ref e.g. PSS-7Q4K-20931"
                      className={cn(fieldInputClass, 'h-8 w-48 text-xs')}
                    />
                    <input
                      type="text"
                      value={linkTicketInput}
                      onChange={(e) => setLinkTicketInput(e.target.value)}
                      placeholder="Link ticket ref…"
                      className={cn(fieldInputClass, 'h-8 w-40 text-xs')}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        updateCase(
                          selected.id,
                          {
                            relatedOrderRef: linkOrderInput.trim() || selected.relatedOrderRef,
                            relatedTicketRef: linkTicketInput.trim() || selected.relatedTicketRef,
                          },
                          'Linked records updated',
                        )
                        setLinkOrderInput('')
                        setLinkTicketInput('')
                      }}
                      className="h-8 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-tonal"
                    >
                      Link
                    </button>
                  </div>
                </div>

                {/* Attachments */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-tonal/40 px-3.5 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <Paperclip className="size-3.5 text-muted-foreground" />
                    {selected.attachments.length === 0 ? (
                      <span className="text-muted-foreground">No attachments</span>
                    ) : (
                      selected.attachments.map((att) => (
                        <span key={att} className="rounded bg-surface px-2 py-0.5 ring-1 ring-border">
                          {att}
                        </span>
                      ))
                    )}
                  </div>
                  <label className="cursor-pointer font-semibold text-brand-ink hover:underline">
                    + Attach file
                    <input
                      type="file"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) {
                          updateCase(
                            selected.id,
                            { attachments: [...selected.attachments, f.name] },
                            `Attached ${f.name}`,
                          )
                        }
                      }}
                    />
                  </label>
                </div>

                {/* Conversation Thread: clearly distinguishes Internal Notes vs Requester Messages */}
                <div className="rounded-xl border border-border p-4">
                  <p className="font-display text-sm font-bold">Conversation & Internal Notes</p>
                  <ul className="mt-3 flex flex-col gap-2.5">
                    {selected.messages.map((m) => (
                      <li
                        key={m.id}
                        className={cn(
                          'rounded-xl border p-3 text-xs',
                          m.kind === 'internal'
                            ? 'border-warning/40 bg-warning/10'
                            : m.kind === 'staff'
                              ? 'border-brand/30 bg-lime/10'
                              : 'border-border bg-tonal/60',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                            {m.kind === 'internal' && <Lock className="size-3 text-warning" />}
                            {m.author}
                          </span>
                          <span className="text-[11px] text-subtle">
                            {m.kind === 'internal'
                              ? 'Internal Staff Note (Private)'
                              : m.kind === 'staff'
                                ? 'Reply to Requester'
                                : 'Requester'}{' '}
                            · {m.time}
                          </span>
                        </div>
                        <p className="mt-1.5 leading-relaxed text-foreground">{m.body}</p>
                      </li>
                    ))}
                  </ul>

                  <form onSubmit={sendMessage} className="mt-4 flex flex-col gap-2.5 border-t border-border pt-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setReplyMode('staff')}
                        className={cn(
                          'h-7 rounded-full px-3 text-xs font-semibold',
                          replyMode === 'staff' ? 'bg-lime text-on-lime' : 'bg-tonal text-muted-foreground',
                        )}
                      >
                        Reply to requester
                      </button>
                      <button
                        type="button"
                        onClick={() => setReplyMode('internal')}
                        className={cn(
                          'inline-flex h-7 items-center gap-1 rounded-full px-3 text-xs font-semibold',
                          replyMode === 'internal' ? 'bg-warning text-white' : 'bg-tonal text-muted-foreground',
                        )}
                      >
                        <Lock className="size-3" /> Internal note only
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      placeholder={
                        replyMode === 'internal'
                          ? 'Write an internal staff note (hidden from requester)…'
                          : 'Write a response to the requester…'
                      }
                      className={fieldTextareaClass}
                    />
                    <button
                      type="submit"
                      className="inline-flex h-8 w-fit items-center gap-1.5 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime hover:bg-lime/85"
                    >
                      <Send className="size-3.5" />
                      {replyMode === 'internal' ? 'Post internal note' : 'Send reply'}
                    </button>
                  </form>
                </div>
              </DialogBody>

              <DialogFooter className="justify-between">
                <span className="text-xs text-muted-foreground">Category: {selected.category}</span>
                {selected.status === 'Resolved' ? (
                  <button
                    type="button"
                    onClick={() => updateCase(selected.id, { status: 'In progress' }, 'Case reopened')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 text-xs font-semibold hover:bg-tonal"
                  >
                    <RefreshCw className="size-3.5" /> Reopen case
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => updateCase(selected.id, { status: 'Resolved' }, 'Case marked resolved')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime hover:bg-lime/85"
                  >
                    <CheckCircle2 className="size-3.5" /> Resolve case
                  </button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Create Case Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Create Support Case / Incident</DialogTitle>
            <DialogDescription>Log an organiser request, buyer issue, or live event-day incident.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createSupportCase}>
            <DialogBody className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <FormField label="Subject" required>
                  <input type="text" value={newCase.subject} onChange={(e) => setNewCase({ ...newCase, subject: e.target.value })} className={fieldInputClass} />
                </FormField>
              </div>
              <FormField label="Requester name" required>
                <input type="text" value={newCase.requesterName} onChange={(e) => setNewCase({ ...newCase, requesterName: e.target.value })} className={fieldInputClass} />
              </FormField>
              <FormField label="Requester type">
                <select value={newCase.requesterType} onChange={(e) => setNewCase({ ...newCase, requesterType: e.target.value as SupportCase['requesterType'] })} className={fieldInputClass}>
                  <option>Attendee</option>
                  <option>Organiser</option>
                  <option>Gate Staff</option>
                  <option>Internal</option>
                </select>
              </FormField>
              <FormField label="Category">
                <select value={newCase.category} onChange={(e) => setNewCase({ ...newCase, category: e.target.value as SupportCategory })} className={fieldInputClass}>
                  {SUPPORT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </FormField>
              <FormField label="Priority">
                <select value={newCase.priority} onChange={(e) => setNewCase({ ...newCase, priority: e.target.value as SupportPriority })} className={fieldInputClass}>
                  <option>Low</option>
                  <option>Medium</option>
                  <option>High</option>
                  <option>Critical</option>
                </select>
              </FormField>
              <FormField label="Related event">
                <select value={newCase.relatedEventId} onChange={(e) => setNewCase({ ...newCase, relatedEventId: e.target.value })} className={fieldInputClass}>
                  {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
                </select>
              </FormField>
              <FormField label="Order / Ticket reference">
                <input type="text" value={newCase.relatedOrderRef} onChange={(e) => setNewCase({ ...newCase, relatedOrderRef: e.target.value })} placeholder="PSS-..." className={fieldInputClass} />
              </FormField>
              <div className="sm:col-span-2">
                <FormField label="Description">
                  <textarea rows={3} value={newCase.description} onChange={(e) => setNewCase({ ...newCase, description: e.target.value })} className={fieldTextareaClass} />
                </FormField>
              </div>
              <label className="sm:col-span-2 flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={newCase.isEventDayIncident}
                  onChange={(e) => setNewCase({ ...newCase, isEventDayIncident: e.target.checked })}
                  className="size-4 accent-[#C8F53C]"
                />
                Flag as live Event-Day Incident
              </label>
            </DialogBody>
            <DialogFooter>
              <button type="button" onClick={() => setCreateOpen(false)} className="h-9 rounded-lg border border-border px-3.5 text-xs font-medium">Cancel</button>
              <button type="submit" className="h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">Create case</button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
