'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Inbox,
  MessageSquarePlus,
  MoreHorizontal,
  Plus,
  Sparkles,
  UserCheck,
  XCircle,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { formatNumber } from '@/lib/format'
import type { EventRequest, EventRequestStatus, RequestFollowUp } from '@/lib/ops-types'

const PAGE_SIZE = 7
const STAFF_OFFICERS = ['Unassigned', 'Amaka Obi', 'Ruth Ekpo', 'Daniel Onwuegbule', 'Tobi Alabi']

function reqTone(status: EventRequestStatus): StatusTone {
  switch (status) {
    case 'New':
      return 'info'
    case 'Under Review':
      return 'warning'
    case 'Awaiting Organiser':
      return 'neutral'
    case 'Approved':
      return 'lime'
    case 'Rejected':
      return 'error'
    case 'Converted':
      return 'success'
  }
}

export function EventRequestsModule() {
  const router = useRouter()
  const { requests, setRequests, organisers, appendAuditLog, setIntent } = usePassOps()

  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [dateFilter, setDateFilter] = useState('')
  const [page, setPage] = useState(0)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [noteInput, setNoteInput] = useState('')
  const [followUpChannel, setFollowUpChannel] = useState<RequestFollowUp['channel']>('Phone')
  const [followUpSummary, setFollowUpSummary] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [newReq, setNewReq] = useState({
    eventName: '',
    organiserName: '',
    contactPerson: '',
    email: '',
    phone: '',
    category: 'Business',
    proposedDate: '2027-05-20',
    proposedVenue: '',
    expectedAttendance: 1000,
    ticketingArrangement: 'PASS Managed Ticketing + Gate Scanners',
    expectedTicketPrices: 'Regular ₦15,000 · VIP ₦45,000',
    additionalRequirements: '',
  })
  const [createErr, setCreateErr] = useState('')

  const [confirmAction, setConfirmAction] = useState<{
    kind: 'approve' | 'reject' | 'request_info'
    request: EventRequest
  } | null>(null)

  const selected = useMemo(
    () => requests.find((r) => r.id === selectedId) ?? null,
    [requests, selectedId],
  )

  const kpis = useMemo(() => {
    const count = (s: EventRequestStatus) => requests.filter((r) => r.status === s).length
    return [
      { id: 'total', label: 'Total requests', value: formatNumber(requests.length), icon: Inbox },
      { id: 'new', label: 'New', value: formatNumber(count('New')), accent: 'lime' as const, icon: Sparkles },
      { id: 'review', label: 'Under review', value: formatNumber(count('Under Review')), accent: 'warning' as const, icon: Clock },
      { id: 'awaiting', label: 'Awaiting organiser', value: formatNumber(count('Awaiting Organiser')), icon: MessageSquarePlus },
      { id: 'approved', label: 'Approved', value: formatNumber(count('Approved')), accent: 'success' as const, icon: CheckCircle2 },
      { id: 'rejected', label: 'Rejected', value: formatNumber(count('Rejected')), accent: 'error' as const, icon: XCircle },
      { id: 'converted', label: 'Converted to events', value: formatNumber(count('Converted')), icon: ArrowRight },
    ]
  }, [requests])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return requests.filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false
      if (dateFilter && r.proposedDate < dateFilter) return false
      if (!q) return true
      return (
        r.reference.toLowerCase().includes(q) ||
        r.eventName.toLowerCase().includes(q) ||
        r.organiserName.toLowerCase().includes(q) ||
        r.contactPerson.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q)
      )
    })
  }, [requests, query, statusFilter, categoryFilter, dateFilter])

  const paged = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)

  function createManualRequest(e: React.FormEvent) {
    e.preventDefault()
    if (!newReq.eventName.trim() || !newReq.organiserName.trim() || !newReq.contactPerson.trim() || !newReq.email.trim()) {
      setCreateErr('Event name, organiser name, contact person, and email are required.')
      return
    }
    const matchedOrg = organisers.find(
      (o) =>
        o.name.toLowerCase() === newReq.organiserName.trim().toLowerCase() ||
        o.email.toLowerCase() === newReq.email.trim().toLowerCase(),
    )
    const created: EventRequest = {
      id: `req-${Date.now()}`,
      reference: `REQ-2026-0${46 + requests.length}`,
      eventName: newReq.eventName.trim(),
      organiserId: matchedOrg?.id,
      organiserName: newReq.organiserName.trim(),
      contactPerson: newReq.contactPerson.trim(),
      email: newReq.email.trim(),
      phone: newReq.phone.trim() || '+234 800 000 0000',
      category: newReq.category,
      proposedDate: newReq.proposedDate,
      proposedVenue: newReq.proposedVenue.trim() || 'TBD Venue',
      expectedAttendance: Number(newReq.expectedAttendance) || 500,
      ticketingArrangement: newReq.ticketingArrangement.trim(),
      expectedTicketPrices: newReq.expectedTicketPrices.trim(),
      additionalRequirements: newReq.additionalRequirements.trim() || 'Standard PASS setup.',
      requestDate: '23 Dec 2026',
      assignedStaff: 'Daniel Onwuegbule',
      status: 'New',
      documents: [],
      notes: [],
      followUps: [],
      timeline: [{ date: 'Just now', label: 'Request logged manually by staff', actor: 'Daniel Onwuegbule' }],
    }
    setRequests((prev) => [created, ...prev])
    appendAuditLog({
      actor: 'Daniel Onwuegbule',
      role: 'Operations Manager',
      action: 'Created manual event request',
      actionType: 'Create',
      module: 'Event Requests',
      relatedRecord: created.reference,
      relatedEvent: created.eventName,
      ipOrDevice: 'PASS Ops Web',
      outcome: 'Success',
      context: `Organiser: ${created.organiserName}`,
    })
    toast.success('Event request logged', { description: created.reference })
    setCreateOpen(false)
    setSelectedId(created.id)
  }

  function assignStaff(reqId: string, staffName: string) {
    setRequests((prev) =>
      prev.map((r) =>
        r.id === reqId
          ? {
              ...r,
              assignedStaff: staffName,
              status: r.status === 'New' && staffName !== 'Unassigned' ? 'Under Review' : r.status,
              timeline: [...r.timeline, { date: 'Just now', label: `Assigned to ${staffName}`, actor: 'Daniel Onwuegbule' }],
            }
          : r,
      ),
    )
    toast.success(`Assigned to ${staffName}`)
  }

  function changeStatus(reqId: string, nextStatus: EventRequestStatus) {
    setRequests((prev) =>
      prev.map((r) =>
        r.id === reqId
          ? {
              ...r,
              status: nextStatus,
              timeline: [...r.timeline, { date: 'Just now', label: `Status changed to ${nextStatus}`, actor: 'Daniel Onwuegbule' }],
            }
          : r,
      ),
    )
    toast.success(`Request status updated to ${nextStatus}`)
  }

  function handleConfirm(reason?: string) {
    if (!confirmAction) return
    const { kind, request } = confirmAction
    const nextStatus: EventRequestStatus =
      kind === 'approve' ? 'Approved' : kind === 'reject' ? 'Rejected' : 'Awaiting Organiser'
    const label =
      kind === 'approve'
        ? 'Approved event request'
        : kind === 'reject'
          ? `Rejected: ${reason ?? ''}`
          : `Additional info requested: ${reason ?? ''}`

    setRequests((prev) =>
      prev.map((r) =>
        r.id === request.id
          ? {
              ...r,
              status: nextStatus,
              timeline: [...r.timeline, { date: 'Just now', label, actor: 'Daniel Onwuegbule' }],
            }
          : r,
      ),
    )
    appendAuditLog({
      actor: 'Daniel Onwuegbule',
      role: 'Operations Manager',
      action: `${kind === 'approve' ? 'Approved' : kind === 'reject' ? 'Rejected' : 'Requested info for'} ${request.reference}`,
      actionType: 'Approval',
      module: 'Event Requests',
      relatedRecord: request.reference,
      relatedEvent: request.eventName,
      ipOrDevice: 'PASS Ops Web',
      outcome: 'Success',
      context: reason ?? label,
    })
    toast.success(label)
  }

  function convertToEvent(req: EventRequest) {
    const matchedOrg =
      (req.organiserId && organisers.find((o) => o.id === req.organiserId)) ||
      organisers.find(
        (o) =>
          o.name.toLowerCase() === req.organiserName.toLowerCase() ||
          o.email.toLowerCase() === req.email.toLowerCase(),
      )

    setIntent({
      draftFromRequest: {
        sourceRequestId: req.id,
        sourceRequestRef: req.reference,
        organiserId: matchedOrg?.id,
        organiserName: matchedOrg?.name ?? req.organiserName,
        contactPerson: req.contactPerson,
        email: req.email,
        phone: req.phone,
        title: req.eventName,
        category: req.category,
        isoDate: req.proposedDate,
        venue: req.proposedVenue,
        expectedAttendance: req.expectedAttendance,
        ticketingNotes: `${req.ticketingArrangement} (${req.expectedTicketPrices})`,
      },
    })
    setSelectedId(null)
    router.push('/events')
  }

  function addNote(e: React.FormEvent) {
    e.preventDefault()
    if (!selected || !noteInput.trim()) return
    const body = noteInput.trim()
    setRequests((prev) =>
      prev.map((r) =>
        r.id === selected.id
          ? { ...r, notes: [{ id: `rn-${Date.now()}`, author: 'Daniel Onwuegbule', createdAt: 'Just now', body }, ...r.notes] }
          : r,
      ),
    )
    setNoteInput('')
    toast.success('Internal note added')
  }

  function addFollowUp(e: React.FormEvent) {
    e.preventDefault()
    if (!selected || !followUpSummary.trim()) return
    const entry: RequestFollowUp = {
      id: `rf-${Date.now()}`,
      date: '23 Dec 2026, Just now',
      author: 'Daniel Onwuegbule',
      channel: followUpChannel,
      summary: followUpSummary.trim(),
    }
    setRequests((prev) =>
      prev.map((r) =>
        r.id === selected.id
          ? {
              ...r,
              followUps: [entry, ...r.followUps],
              timeline: [...r.timeline, { date: 'Just now', label: `${followUpChannel} follow-up logged`, actor: 'Daniel Onwuegbule' }],
            }
          : r,
      ),
    )
    setFollowUpSummary('')
    toast.success('Follow-up recorded')
  }

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-6 md:px-6 md:py-8 xl:px-8">
      <OpsPageHeader
        eyebrow="Workspace · Managed Intake"
        title="Event Requests"
        description="Review managed event proposals from organisers, coordinate follow-ups, and convert approved requests into live PASS events."
        actions={
          <button
            type="button"
            onClick={() => {
              setCreateErr('')
              setCreateOpen(true)
            }}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-lime px-3.5 text-[13px] font-semibold text-on-lime hover:bg-lime/85"
          >
            <Plus className="size-4" />
            Create request
          </button>
        }
      />

      <KpiGrid items={kpis} columns={7} />

      <Panel>
        <PanelHeader
          icon={Inbox}
          title="Request Directory"
          description={`${filtered.length} requests`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SearchField
                value={query}
                onChange={(v) => {
                  setQuery(v)
                  setPage(0)
                }}
                placeholder="Search ref, event, organiser…"
                className="w-56"
              />
              <FilterSelect
                label="Request status"
                value={statusFilter}
                onChange={(v) => {
                  setStatusFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All statuses' },
                  { value: 'New', label: 'New' },
                  { value: 'Under Review', label: 'Under Review' },
                  { value: 'Awaiting Organiser', label: 'Awaiting Organiser' },
                  { value: 'Approved', label: 'Approved' },
                  { value: 'Rejected', label: 'Rejected' },
                  { value: 'Converted', label: 'Converted' },
                ]}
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
                  { value: 'Business', label: 'Business' },
                  { value: 'Music', label: 'Music' },
                  { value: 'Technology', label: 'Technology' },
                  { value: 'Faith', label: 'Faith' },
                ]}
              />
              <input
                type="date"
                aria-label="Proposed date from"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="h-9 rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground"
              />
            </div>
          }
        />

        <div className="mt-4 overflow-x-auto">
          {paged.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title="No event requests found"
              description="Clear search or date filters to view incoming managed requests."
            />
          ) : (
            <table className="w-full min-w-[1100px] text-left text-[13px]">
              <thead>
                <tr className="border-y border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                  <th className="px-5 py-2.5 font-medium">Reference</th>
                  <th className="px-3 py-2.5 font-medium">Event Name</th>
                  <th className="px-3 py-2.5 font-medium">Organiser / Contact</th>
                  <th className="px-3 py-2.5 font-medium">Email & Phone</th>
                  <th className="px-3 py-2.5 font-medium">Category</th>
                  <th className="px-3 py-2.5 font-medium">Proposed Date</th>
                  <th className="px-3 py-2.5 text-right font-medium">Expected</th>
                  <th className="px-3 py-2.5 font-medium">Requested</th>
                  <th className="px-3 py-2.5 font-medium">Assigned Staff</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => setSelectedId(r.id)}
                    className="cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-tonal"
                  >
                    <td className="px-5 py-3 font-mono text-xs text-foreground">{r.reference}</td>
                    <td className="px-3 py-3 font-medium text-foreground">{r.eventName}</td>
                    <td className="px-3 py-3">
                      <span className="block text-foreground">{r.organiserName}</span>
                      <span className="block text-xs text-muted-foreground">{r.contactPerson}</span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="block text-xs text-muted-foreground">{r.email}</span>
                      <span className="block text-xs text-subtle tabular">{r.phone}</span>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">{r.category}</td>
                    <td className="px-3 py-3 whitespace-nowrap tabular text-muted-foreground">{r.proposedDate}</td>
                    <td className="px-3 py-3 text-right font-display font-bold tabular">{formatNumber(r.expectedAttendance)}</td>
                    <td className="px-3 py-3 whitespace-nowrap text-xs text-subtle">{r.requestDate}</td>
                    <td className="px-3 py-3 text-xs text-foreground">{r.assignedStaff}</td>
                    <td className="px-3 py-3">
                      <StatusPill tone={reqTone(r.status)} dot>
                        {r.status}
                      </StatusPill>
                    </td>
                    <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:bg-tonal hover:text-foreground">
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56">
                          <DropdownMenuItem onClick={() => setSelectedId(r.id)}>Inspect request</DropdownMenuItem>
                          {r.status === 'Approved' && (
                            <DropdownMenuItem onClick={() => convertToEvent(r)}>
                              <ArrowRight /> Convert into event
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          {r.status !== 'Approved' && r.status !== 'Converted' && (
                            <DropdownMenuItem onClick={() => setConfirmAction({ kind: 'approve', request: r })}>
                              <CheckCircle2 /> Approve request
                            </DropdownMenuItem>
                          )}
                          {r.status !== 'Awaiting Organiser' && r.status !== 'Converted' && (
                            <DropdownMenuItem onClick={() => setConfirmAction({ kind: 'request_info', request: r })}>
                              Request additional info
                            </DropdownMenuItem>
                          )}
                          {r.status !== 'Rejected' && r.status !== 'Converted' && (
                            <DropdownMenuItem variant="destructive" onClick={() => setConfirmAction({ kind: 'reject', request: r })}>
                              <XCircle /> Reject request
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <DataTablePagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
      </Panel>

      {/* Request Details Drawer */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelectedId(null)}>
        <DialogContent variant="drawer">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-subtle">{selected.reference}</span>
                  <StatusPill tone={reqTone(selected.status)} dot>{selected.status}</StatusPill>
                  {selected.convertedEventId && (
                    <StatusPill tone="success">Event ID: {selected.convertedEventId}</StatusPill>
                  )}
                </div>
                <DialogTitle className="mt-2">{selected.eventName}</DialogTitle>
                <DialogDescription>
                  {selected.organiserName} · Requested {selected.requestDate}
                </DialogDescription>
              </DialogHeader>

              <DialogBody className="flex flex-col gap-5">
                {selected.status === 'Converted' && selected.convertedEventId && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-xs text-success">
                    <span>
                      This request has been converted into an event ({selected.convertedEventId}) without duplicating the organiser record.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setIntent({ eventId: selected.convertedEventId })
                        setSelectedId(null)
                        router.push('/events')
                      }}
                      className="shrink-0 font-semibold underline"
                    >
                      Open Event →
                    </button>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label="Assigned Operations Officer">
                    <select
                      value={selected.assignedStaff}
                      onChange={(e) => assignStaff(selected.id, e.target.value)}
                      className={fieldInputClass}
                    >
                      {STAFF_OFFICERS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </FormField>
                  <FormField label="Request Status">
                    <select
                      value={selected.status}
                      disabled={selected.status === 'Converted'}
                      onChange={(e) => changeStatus(selected.id, e.target.value as EventRequestStatus)}
                      className={fieldInputClass}
                    >
                      {(['New', 'Under Review', 'Awaiting Organiser', 'Approved', 'Rejected', 'Converted'] as EventRequestStatus[]).map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </FormField>
                </div>

                <dl className="grid gap-3 sm:grid-cols-2">
                  <DetailKv label="Contact Person" value={`${selected.contactPerson} · ${selected.phone}`} />
                  <DetailKv label="Email" value={selected.email} />
                  <DetailKv label="Proposed Venue" value={selected.proposedVenue} />
                  <DetailKv label="Proposed Date & Size" value={`${selected.proposedDate} · ${formatNumber(selected.expectedAttendance)} guests`} />
                  <DetailKv label="Ticketing Arrangement" value={selected.ticketingArrangement} />
                  <DetailKv label="Expected Ticket Prices" value={selected.expectedTicketPrices} />
                </dl>

                <div className="rounded-xl border border-border bg-tonal/50 p-3.5 text-xs">
                  <p className="font-semibold text-foreground">Additional Requirements & Uploaded Documents</p>
                  <p className="mt-1 text-muted-foreground">{selected.additionalRequirements}</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {selected.documents.length === 0 ? (
                      <span className="text-subtle">No documents attached yet.</span>
                    ) : (
                      selected.documents.map((d) => (
                        <span key={d} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs">
                          <FileText className="size-3.5 text-muted-foreground" /> {d}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                {/* Request Timeline */}
                <div className="rounded-xl border border-border p-4">
                  <p className="font-display text-sm font-bold">Request Status Timeline</p>
                  <ol className="mt-3 flex flex-col gap-2.5">
                    {selected.timeline.map((t, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs">
                        <span className="mt-1 size-2 shrink-0 rounded-full bg-lime ring-2 ring-brand/30" />
                        <div>
                          <p className="font-medium text-foreground">{t.label}</p>
                          <p className="text-[11px] text-subtle">{t.date} · {t.actor}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Follow-up & Internal Notes */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-border p-3.5">
                    <p className="font-display text-sm font-bold">Record Follow-up</p>
                    <form onSubmit={addFollowUp} className="mt-2.5 flex flex-col gap-2">
                      <select
                        value={followUpChannel}
                        onChange={(e) => setFollowUpChannel(e.target.value as RequestFollowUp['channel'])}
                        className={fieldInputClass}
                      >
                        <option value="Phone">Phone</option>
                        <option value="Email">Email</option>
                        <option value="WhatsApp">WhatsApp</option>
                        <option value="Meeting">Meeting</option>
                      </select>
                      <input
                        type="text"
                        value={followUpSummary}
                        onChange={(e) => setFollowUpSummary(e.target.value)}
                        placeholder="Follow-up summary…"
                        className={fieldInputClass}
                      />
                      <button type="submit" className="h-8 rounded-lg border border-border bg-surface text-xs font-semibold hover:bg-tonal">
                        Log follow-up
                      </button>
                    </form>
                    <ul className="mt-3 flex flex-col gap-2">
                      {selected.followUps.map((f) => (
                        <li key={f.id} className="rounded-lg bg-tonal px-2.5 py-2 text-xs">
                          <span className="font-semibold text-foreground">{f.channel}</span> · {f.summary}
                          <p className="mt-0.5 text-[10px] text-subtle">{f.author} · {f.date}</p>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-border p-3.5">
                    <p className="font-display text-sm font-bold">Internal Notes</p>
                    <form onSubmit={addNote} className="mt-2.5 flex flex-col gap-2">
                      <textarea
                        rows={2}
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="Internal review note…"
                        className={fieldTextareaClass}
                      />
                      <button type="submit" className="h-8 rounded-lg border border-border bg-surface text-xs font-semibold hover:bg-tonal">
                        Add note
                      </button>
                    </form>
                    <ul className="mt-3 flex flex-col gap-2">
                      {selected.notes.map((n) => (
                        <li key={n.id} className="rounded-lg bg-tonal px-2.5 py-2 text-xs">
                          {n.body}
                          <p className="mt-0.5 text-[10px] text-subtle">{n.author} · {n.createdAt}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </DialogBody>

              <DialogFooter className="justify-between">
                <div className="flex flex-wrap gap-2">
                  {selected.status !== 'Converted' && selected.status !== 'Rejected' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'request_info', request: selected })}
                        className="inline-flex h-8 items-center rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
                      >
                        Request info
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'reject', request: selected })}
                        className="inline-flex h-8 items-center rounded-lg border border-error/40 bg-error/10 px-3 text-xs font-semibold text-error hover:bg-error/20"
                      >
                        Reject
                      </button>
                    </>
                  )}
                </div>
                <div className="flex gap-2">
                  {selected.status !== 'Approved' && selected.status !== 'Converted' && (
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ kind: 'approve', request: selected })}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime hover:bg-lime/85"
                    >
                      <UserCheck className="size-3.5" /> Approve request
                    </button>
                  )}
                  {selected.status === 'Approved' && (
                    <button
                      type="button"
                      onClick={() => convertToEvent(selected)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime hover:bg-lime/85"
                    >
                      Convert into Event <ArrowRight className="size-3.5" />
                    </button>
                  )}
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Manual Request Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create Managed Event Request</DialogTitle>
            <DialogDescription>Log an organiser request received via phone, email, or account management.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createManualRequest} className="flex min-h-0 flex-1 flex-col">
            <DialogBody className="grid gap-3.5 sm:grid-cols-2">
              {createErr && <p className="sm:col-span-2 text-xs font-medium text-error">{createErr}</p>}
              <FormField label="Proposed event name" required>
                <input type="text" value={newReq.eventName} onChange={(e) => setNewReq({ ...newReq, eventName: e.target.value })} className={fieldInputClass} />
              </FormField>
              <FormField label="Organiser / company" required>
                <input type="text" value={newReq.organiserName} onChange={(e) => setNewReq({ ...newReq, organiserName: e.target.value })} className={fieldInputClass} />
              </FormField>
              <FormField label="Contact person" required>
                <input type="text" value={newReq.contactPerson} onChange={(e) => setNewReq({ ...newReq, contactPerson: e.target.value })} className={fieldInputClass} />
              </FormField>
              <FormField label="Email" required>
                <input type="email" value={newReq.email} onChange={(e) => setNewReq({ ...newReq, email: e.target.value })} className={fieldInputClass} />
              </FormField>
              <FormField label="Phone">
                <input type="tel" value={newReq.phone} onChange={(e) => setNewReq({ ...newReq, phone: e.target.value })} className={fieldInputClass} />
              </FormField>
              <FormField label="Category">
                <select value={newReq.category} onChange={(e) => setNewReq({ ...newReq, category: e.target.value })} className={fieldInputClass}>
                  <option>Business</option>
                  <option>Music</option>
                  <option>Technology</option>
                  <option>Faith</option>
                </select>
              </FormField>
              <FormField label="Proposed date">
                <input type="date" value={newReq.proposedDate} onChange={(e) => setNewReq({ ...newReq, proposedDate: e.target.value })} className={fieldInputClass} />
              </FormField>
              <FormField label="Expected attendance">
                <input type="number" min={50} value={newReq.expectedAttendance} onChange={(e) => setNewReq({ ...newReq, expectedAttendance: Number(e.target.value) })} className={fieldInputClass} />
              </FormField>
              <div className="sm:col-span-2">
                <FormField label="Proposed venue">
                  <input type="text" value={newReq.proposedVenue} onChange={(e) => setNewReq({ ...newReq, proposedVenue: e.target.value })} className={fieldInputClass} />
                </FormField>
              </div>
              <div className="sm:col-span-2">
                <FormField label="Expected ticket prices & arrangement">
                  <input type="text" value={newReq.expectedTicketPrices} onChange={(e) => setNewReq({ ...newReq, expectedTicketPrices: e.target.value })} className={fieldInputClass} />
                </FormField>
              </div>
            </DialogBody>
            <DialogFooter>
              <button type="button" onClick={() => setCreateOpen(false)} className="h-9 rounded-lg border border-border px-3.5 text-xs font-medium">Cancel</button>
              <button type="submit" className="h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime hover:bg-lime/85">Save request</button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmAction}
        onOpenChange={(o) => !o && setConfirmAction(null)}
        title={
          confirmAction?.kind === 'approve'
            ? `Approve request ${confirmAction.request.reference}?`
            : confirmAction?.kind === 'reject'
              ? `Reject request ${confirmAction.request.reference}?`
              : `Request more information for ${confirmAction?.request.reference ?? ''}?`
        }
        description={
          confirmAction?.kind === 'approve'
            ? 'Approving unlocks the conversion workflow so you can launch the prefilled Event Creation Wizard.'
            : 'Logs the outcome in the request timeline and audit log.'
        }
        tone={confirmAction?.kind === 'approve' ? 'lime' : confirmAction?.kind === 'reject' ? 'danger' : 'warning'}
        requireReason={confirmAction?.kind !== 'approve'}
        onConfirm={handleConfirm}
      />
    </div>
  )
}
