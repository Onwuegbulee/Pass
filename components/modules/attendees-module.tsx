'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Mail,
  ReceiptText,
  ShieldCheck,
  Ticket,
  UserCheck,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { usePassOps } from '@/components/providers/pass-ops-provider'
import { Panel, PanelHeader, StatusPill } from '@/components/dashboard/panel'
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
import type { TicketRecord } from '@/lib/ops-types'

const PAGE_SIZE = 7

export function AttendeesModule() {
  const router = useRouter()
  const { tickets, events, organisers, setIntent, appendAuditLog } = usePassOps()

  const [query, setQuery] = useState('')
  const [eventFilter, setEventFilter] = useState('All')
  const [organiserFilter, setOrganiserFilter] = useState('All')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [checkinFilter, setCheckinFilter] = useState('All')
  const [regDateFilter, setRegDateFilter] = useState('')
  const [page, setPage] = useState(0)

  const [selectedTicket, setSelectedTicket] = useState<TicketRecord | null>(null)
  const [attendeeNotes, setAttendeeNotes] = useState<Record<string, string[]>>({})
  const [noteInput, setNoteInput] = useState('')

  const [exportOpen, setExportOpen] = useState(false)
  const [exportScope, setExportScope] = useState<'filtered' | 'event' | 'checked_in' | 'not_checked_in'>('filtered')
  const [exportEventId, setExportEventId] = useState(events[0]?.id ?? '')

  // Valid registrations exclude failed/abandoned; still clearly separate registrations vs unique people
  const validRegistrations = useMemo(
    () => tickets.filter((t) => !['Cancelled', 'Revoked', 'Voided'].includes(t.status)),
    [tickets],
  )

  const kpis = useMemo(() => {
    const uniqueEmails = new Set(validRegistrations.map((t) => t.holderEmail.toLowerCase()))
    const checkedIn = validRegistrations.filter((t) => t.checkinStatus === 'Checked in').length
    const notCheckedIn = validRegistrations.filter((t) => t.checkinStatus === 'Not checked in').length
    const freeRegs = validRegistrations.filter((t) => t.eventId === 'ommw-2027').length
    const paidHolders = validRegistrations.length - freeRegs

    return [
      { id: 'regs', label: 'Attendee registrations', value: formatNumber(validRegistrations.length), hint: 'Total ticket-holder slots', icon: Ticket },
      { id: 'unique', label: 'Unique attendees', value: formatNumber(uniqueEmails.size), hint: 'Deduplicated by email', accent: 'lime' as const, icon: Users },
      { id: 'checked', label: 'Checked-in', value: formatNumber(checkedIn), accent: 'success' as const, icon: UserCheck },
      { id: 'pending', label: 'Not yet checked in', value: formatNumber(notCheckedIn), icon: Clock },
      { id: 'free', label: 'Free registrations', value: formatNumber(freeRegs), icon: CheckCircle2 },
      { id: 'paid', label: 'Paid ticket holders', value: formatNumber(paidHolders), icon: Ticket },
    ]
  }, [validRegistrations])

  const categories = useMemo(
    () => Array.from(new Set(validRegistrations.map((t) => t.category))),
    [validRegistrations],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return validRegistrations.filter((t) => {
      if (eventFilter !== 'All' && t.eventId !== eventFilter) return false
      if (organiserFilter !== 'All' && t.organiserId !== organiserFilter) return false
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false
      if (checkinFilter !== 'All' && t.checkinStatus !== checkinFilter) return false
      if (regDateFilter && !t.issueDate.toLowerCase().includes(regDateFilter.toLowerCase())) return false
      if (!q) return true
      return (
        t.holderName.toLowerCase().includes(q) ||
        t.holderEmail.toLowerCase().includes(q) ||
        t.holderPhone.toLowerCase().includes(q) ||
        t.reference.toLowerCase().includes(q)
      )
    })
  }, [validRegistrations, query, eventFilter, organiserFilter, categoryFilter, checkinFilter, regDateFilter])

  const paged = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)

  const selectedPersonTickets = useMemo(() => {
    if (!selectedTicket) return []
    return tickets.filter(
      (t) => t.holderEmail.toLowerCase() === selectedTicket.holderEmail.toLowerCase(),
    )
  }, [selectedTicket, tickets])

  const exportRows = useMemo(() => {
    if (exportScope === 'filtered') return filtered
    if (exportScope === 'event') return validRegistrations.filter((t) => t.eventId === exportEventId)
    if (exportScope === 'checked_in') return validRegistrations.filter((t) => t.checkinStatus === 'Checked in')
    return validRegistrations.filter((t) => t.checkinStatus === 'Not checked in')
  }, [exportScope, exportEventId, filtered, validRegistrations])

  function confirmExport() {
    downloadCsv(
      `pass-attendees-${exportScope}.csv`,
      ['Attendee Name', 'Email', 'Phone', 'Event', 'Organiser', 'Ticket Category', 'Ticket Reference', 'Registration Date', 'Check-in Status', 'Check-in Time'],
      exportRows.map((t) => [
        t.holderName,
        t.holderEmail,
        t.holderPhone,
        t.eventTitle,
        t.organiserName,
        t.category,
        t.reference,
        t.issueDate,
        t.checkinStatus,
        t.checkinTime ?? '—',
      ]),
    )
    appendAuditLog({
      actor: 'Daniel Onwuegbule',
      role: 'Operations Manager',
      action: `Exported ${exportRows.length} attendee records (${exportScope})`,
      actionType: 'Update',
      module: 'Attendees',
      relatedRecord: `Scope: ${exportScope}`,
      ipOrDevice: 'PASS Ops Web',
      outcome: 'Success',
      context: 'PII export authorized for internal Operations user.',
    })
    toast.success(`Exported ${exportRows.length} attendee records`)
    setExportOpen(false)
  }

  function addNote(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedTicket || !noteInput.trim()) return
    const key = selectedTicket.holderEmail.toLowerCase()
    setAttendeeNotes((prev) => ({
      ...prev,
      [key]: [noteInput.trim(), ...(prev[key] ?? [])],
    }))
    setNoteInput('')
    toast.success('Internal attendee note saved')
  }

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-6 md:px-6 md:py-8 xl:px-8">
      <OpsPageHeader
        eyebrow="Ticketing · Attendee Directory"
        title="Attendees"
        description="Platform-wide view of registered ticket holders. Ticket registrations and deduplicated unique people are tracked separately."
        actions={
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-lime px-3.5 text-[13px] font-semibold text-on-lime hover:bg-lime/85"
          >
            <Download className="size-4" />
            Export attendees
          </button>
        }
      />

      <KpiGrid items={kpis} columns={6} />

      <Panel>
        <PanelHeader
          icon={Users}
          title="Attendee Directory"
          description={`${filtered.length} registrations (${new Set(filtered.map((t) => t.holderEmail.toLowerCase())).size} unique people)`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SearchField
                value={query}
                onChange={(v) => {
                  setQuery(v)
                  setPage(0)
                }}
                placeholder="Name, email, phone, ticket ref…"
                className="w-56"
              />
              <FilterSelect
                label="Event"
                value={eventFilter}
                onChange={(v) => {
                  setEventFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All events' },
                  ...events.map((e) => ({ value: e.id, label: e.title })),
                ]}
              />
              <FilterSelect
                label="Organiser"
                value={organiserFilter}
                onChange={(v) => {
                  setOrganiserFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All organisers' },
                  ...organisers.map((o) => ({ value: o.id, label: o.name })),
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
                  ...categories.map((c) => ({ value: c, label: c })),
                ]}
              />
              <FilterSelect
                label="Check-in status"
                value={checkinFilter}
                onChange={(v) => {
                  setCheckinFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All check-in states' },
                  { value: 'Checked in', label: 'Checked in' },
                  { value: 'Not checked in', label: 'Not checked in' },
                ]}
              />
              <input
                type="text"
                aria-label="Registration date filter"
                value={regDateFilter}
                onChange={(e) => {
                  setRegDateFilter(e.target.value)
                  setPage(0)
                }}
                placeholder="Reg. date e.g. 23 Dec"
                className="h-9 w-36 rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground outline-none focus:border-brand/60"
              />
            </div>
          }
        />

        <div className="mt-4 overflow-x-auto">
          {paged.length === 0 ? (
            <EmptyState icon={Users} title="No attendees match your filters" description="Clear filters to see all registered attendees." />
          ) : (
            <table className="w-full min-w-[1080px] text-left text-[13px]">
              <thead>
                <tr className="border-y border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                  <th className="px-5 py-2.5 font-medium">Attendee</th>
                  <th className="px-3 py-2.5 font-medium">Phone</th>
                  <th className="px-3 py-2.5 font-medium">Event & Organiser</th>
                  <th className="px-3 py-2.5 font-medium">Category</th>
                  <th className="px-3 py-2.5 font-medium">Ticket Ref</th>
                  <th className="px-3 py-2.5 font-medium">Registered</th>
                  <th className="px-3 py-2.5 font-medium">Check-in Status</th>
                  <th className="px-3 py-2.5 font-medium">Check-in Time</th>
                  <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((t) => (
                  <tr
                    key={t.reference}
                    onClick={() => setSelectedTicket(t)}
                    className="cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-tonal"
                  >
                    <td className="px-5 py-3">
                      <span className="block font-medium text-foreground">{t.holderName}</span>
                      <span className="block text-xs text-muted-foreground">{t.holderEmail}</span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-xs text-muted-foreground tabular">{t.holderPhone}</td>
                    <td className="px-3 py-3">
                      <span className="block max-w-[200px] truncate text-foreground">{t.eventTitle}</span>
                      <span className="block text-xs text-subtle">{t.organiserName}</span>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">{t.category}</td>
                    <td className="px-3 py-3 font-mono text-xs text-foreground">{t.reference}</td>
                    <td className="px-3 py-3 whitespace-nowrap text-xs text-subtle">{t.issueDate}</td>
                    <td className="px-3 py-3">
                      <StatusPill tone={t.checkinStatus === 'Checked in' ? 'success' : 'neutral'} dot>
                        {t.checkinStatus}
                      </StatusPill>
                    </td>
                    <td className="px-3 py-3 text-xs text-muted-foreground tabular">{t.checkinTime ?? '—'}</td>
                    <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setSelectedTicket(t)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2.5 text-xs font-semibold hover:bg-tonal"
                      >
                        <Eye className="size-3.5" /> Profile
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <DataTablePagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
      </Panel>

      {/* Attendee Profile Drawer */}
      <Dialog open={!!selectedTicket} onOpenChange={(o) => !o && setSelectedTicket(null)}>
        <DialogContent variant="drawer">
          {selectedTicket && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <StatusPill tone="lime">{selectedPersonTickets.length} ticket(s) held</StatusPill>
                  <StatusPill tone={selectedTicket.checkinStatus === 'Checked in' ? 'success' : 'neutral'}>
                    {selectedTicket.checkinStatus}
                  </StatusPill>
                </div>
                <DialogTitle className="mt-2">{selectedTicket.holderName}</DialogTitle>
                <DialogDescription>{selectedTicket.holderEmail} · {selectedTicket.holderPhone}</DialogDescription>
              </DialogHeader>

              <DialogBody className="flex flex-col gap-5">
                <dl className="grid gap-3 sm:grid-cols-2">
                  <DetailKv label="Primary Email" value={selectedTicket.holderEmail} />
                  <DetailKv label="Phone Number" value={selectedTicket.holderPhone} />
                  <DetailKv label="Unique Events Registered" value={new Set(selectedPersonTickets.map((t) => t.eventId)).size} />
                  <DetailKv label="Latest Registration" value={selectedTicket.issueDate} />
                </dl>

                <div>
                  <p className="mb-2 font-display text-sm font-bold">Events Registered & Tickets Held</p>
                  <ul className="flex flex-col gap-2.5">
                    {selectedPersonTickets.map((tk) => (
                      <li key={tk.reference} className="rounded-xl border border-border bg-tonal/50 p-3.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-foreground">{tk.eventTitle}</span>
                          <StatusPill tone={tk.checkinStatus === 'Checked in' ? 'success' : 'neutral'}>
                            {tk.checkinStatus}
                          </StatusPill>
                        </div>
                        <p className="mt-1 text-muted-foreground">
                          Ticket <span className="font-mono text-foreground">{tk.reference}</span> · Order{' '}
                          <span className="font-mono text-foreground">{tk.orderReference}</span> · {tk.category}
                        </p>
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIntent({ ticketRef: tk.reference })
                              setSelectedTicket(null)
                              router.push('/tickets')
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2.5 font-semibold hover:bg-tonal"
                          >
                            <Ticket className="size-3" /> View ticket
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIntent({ orderRef: tk.orderReference })
                              setSelectedTicket(null)
                              router.push('/orders')
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2.5 font-semibold hover:bg-tonal"
                          >
                            <ReceiptText className="size-3" /> View order
                          </button>
                          <button
                            type="button"
                            onClick={() => toast.success('Ticket pass re-sent', { description: tk.holderEmail })}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2.5 font-semibold hover:bg-tonal"
                          >
                            <Mail className="size-3" /> Resend ticket
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-border p-4">
                  <p className="font-display text-sm font-bold">Internal Staff Notes</p>
                  <form onSubmit={addNote} className="mt-2.5 flex gap-2">
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Add internal note about attendee support…"
                      className={fieldInputClass}
                    />
                    <button type="submit" className="h-9 shrink-0 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime">
                      Save
                    </button>
                  </form>
                  <ul className="mt-2.5 flex flex-col gap-1.5 text-xs">
                    {(attendeeNotes[selectedTicket.holderEmail.toLowerCase()] ?? []).map((n, i) => (
                      <li key={i} className="rounded-lg bg-tonal px-3 py-2">{n}</li>
                    ))}
                  </ul>
                </div>
              </DialogBody>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Export Workflow Modal */}
      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Export Attendee Records</DialogTitle>
            <DialogDescription>
              Select an export scope and preview the matching attendee dataset before downloading.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            <div className="rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs text-warning">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <ShieldCheck className="size-4" /> Privacy Notice
              </span>
              <p className="mt-1">
                Attendee contact details (emails & phone numbers) are restricted to authorised PASS Operations and Event Owners. All exports are logged.
              </p>
            </div>

            <FormField label="Export scope">
              <select
                value={exportScope}
                onChange={(e) => setExportScope(e.target.value as typeof exportScope)}
                className={fieldInputClass}
              >
                <option value="filtered">Current filtered results ({filtered.length})</option>
                <option value="event">All attendees for a selected event</option>
                <option value="checked_in">Checked-in attendees only</option>
                <option value="not_checked_in">Not-yet-checked-in attendees only</option>
              </select>
            </FormField>

            {exportScope === 'event' && (
              <FormField label="Select event">
                <select
                  value={exportEventId}
                  onChange={(e) => setExportEventId(e.target.value)}
                  className={fieldInputClass}
                >
                  {events.map((e) => (
                    <option key={e.id} value={e.id}>{e.title}</option>
                  ))}
                </select>
              </FormField>
            )}

            <div className="rounded-xl border border-border bg-tonal/50 p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">Export Preview</span>
                <span className="font-display font-bold tabular text-brand-ink">
                  {exportRows.length} record(s)
                </span>
              </div>
              <ul className="mt-2.5 flex flex-col gap-1.5 text-xs text-muted-foreground">
                {exportRows.slice(0, 4).map((r) => (
                  <li key={r.reference} className="flex justify-between">
                    <span>{r.holderName} · {r.eventTitle}</span>
                    <span className="font-mono text-[11px]">{r.reference}</span>
                  </li>
                ))}
                {exportRows.length > 4 && (
                  <li className="text-[11px] text-subtle">+ {exportRows.length - 4} more rows…</li>
                )}
              </ul>
            </div>
          </DialogBody>
          <DialogFooter>
            <button type="button" onClick={() => setExportOpen(false)} className="h-9 rounded-lg border border-border px-3.5 text-xs font-medium">
              Cancel
            </button>
            <button
              type="button"
              disabled={exportRows.length === 0}
              onClick={confirmExport}
              className="h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime hover:bg-lime/85 disabled:opacity-40"
            >
              Download CSV ({exportRows.length})
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
