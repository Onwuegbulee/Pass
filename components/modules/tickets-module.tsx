'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Ban,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Mail,
  MoreHorizontal,
  ReceiptText,
  RotateCcw,
  ShieldX,
  Ticket,
} from 'lucide-react'
import { toast } from 'sonner'
import { usePassOps } from '@/components/providers/pass-ops-provider'
import { Panel, PanelHeader, StatusPill, type StatusTone } from '@/components/dashboard/panel'
import {
  DataTablePagination,
  DetailKv,
  EmptyState,
  FilterSelect,
  KpiGrid,
  OpsPageHeader,
  QrCredentialMatrix,
  SearchField,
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
import { PassMark } from '@/components/layout/pass-logo'
import { downloadCsv } from '@/lib/export'
import { formatNumber } from '@/lib/format'
import type { CheckinStatus, TicketRecord, TicketStatus } from '@/lib/ops-types'

const PAGE_SIZE = 7
const ALL_TICKET_STATUSES: TicketStatus[] = [
  'Pending',
  'Reserved',
  'Paid',
  'Issued',
  'Checked in',
  'Expired',
  'Cancelled',
  'Refunded',
  'Voided',
  'Revoked',
]

function ticketTone(status: TicketStatus): StatusTone {
  switch (status) {
    case 'Issued':
    case 'Paid':
      return 'lime'
    case 'Checked in':
      return 'success'
    case 'Pending':
    case 'Reserved':
      return 'warning'
    case 'Revoked':
    case 'Voided':
    case 'Cancelled':
      return 'error'
    case 'Refunded':
    case 'Expired':
      return 'neutral'
  }
}

export function TicketsModule() {
  const router = useRouter()
  const { tickets, setTickets, events, organisers, appendAuditLog, intent, setIntent, clearIntent } =
    usePassOps()

  const [query, setQuery] = useState('')
  const [eventFilter, setEventFilter] = useState('All')
  const [organiserFilter, setOrganiserFilter] = useState('All')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [checkinFilter, setCheckinFilter] = useState('All')
  const [page, setPage] = useState(0)

  const [selectedRef, setSelectedRef] = useState<string | null>(null)
  const [confirmAction, setConfirmAction] = useState<{
    kind: 'revoke' | 'cancel'
    ticket: TicketRecord
  } | null>(null)

  useEffect(() => {
    if (intent.ticketRef) {
      setSelectedRef(intent.ticketRef)
      clearIntent()
    } else if (intent.orderRef) {
      setQuery(intent.orderRef)
      clearIntent()
    }
  }, [intent, clearIntent])

  const selected = useMemo(
    () => tickets.find((t) => t.reference === selectedRef) ?? null,
    [tickets, selectedRef],
  )

  const kpis = useMemo(() => {
    const issued = tickets.filter((t) => ['Paid', 'Issued', 'Checked in'].includes(t.status))
    const free = tickets.filter((t) => t.eventId === 'ommw-2027' && ['Issued', 'Checked in'].includes(t.status))
    const paid = issued.length - free.length
    const checkedIn = tickets.filter((t) => t.status === 'Checked in').length
    const unused = tickets.filter((t) => ['Paid', 'Issued'].includes(t.status) && t.checkinStatus === 'Not checked in').length
    const cancelledOrRevoked = tickets.filter((t) => ['Cancelled', 'Revoked', 'Voided'].includes(t.status)).length
    const refunded = tickets.filter((t) => t.status === 'Refunded').length

    return [
      { id: 'issued', label: 'Tickets issued', value: formatNumber(issued.length), icon: Ticket },
      { id: 'paid', label: 'Paid tickets', value: formatNumber(paid), accent: 'lime' as const, icon: CheckCircle2 },
      { id: 'free', label: 'Free registrations', value: formatNumber(free.length), icon: Ticket },
      { id: 'checked', label: 'Checked-in', value: formatNumber(checkedIn), accent: 'success' as const, icon: CheckCircle2 },
      { id: 'unused', label: 'Unused credentials', value: formatNumber(unused), icon: Clock },
      { id: 'revoked', label: 'Cancelled / revoked', value: formatNumber(cancelledOrRevoked), accent: 'error' as const, icon: Ban },
      { id: 'refunded', label: 'Refunded', value: formatNumber(refunded), icon: RotateCcw },
    ]
  }, [tickets])

  const categories = useMemo(() => Array.from(new Set(tickets.map((t) => t.category))), [tickets])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return tickets.filter((t) => {
      if (eventFilter !== 'All' && t.eventId !== eventFilter) return false
      if (organiserFilter !== 'All' && t.organiserId !== organiserFilter) return false
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false
      if (statusFilter !== 'All' && t.status !== statusFilter) return false
      if (checkinFilter !== 'All' && t.checkinStatus !== checkinFilter) return false
      if (!q) return true
      return (
        t.reference.toLowerCase().includes(q) ||
        t.holderName.toLowerCase().includes(q) ||
        t.holderEmail.toLowerCase().includes(q) ||
        t.orderReference.toLowerCase().includes(q) ||
        t.eventTitle.toLowerCase().includes(q)
      )
    })
  }, [tickets, query, eventFilter, organiserFilter, categoryFilter, statusFilter, checkinFilter])

  const paged = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)

  function handleConfirmAction(reason?: string) {
    if (!confirmAction) return
    const { kind, ticket } = confirmAction
    const nextStatus: TicketStatus = kind === 'revoke' ? 'Revoked' : 'Cancelled'

    setTickets((prev) =>
      prev.map((t) =>
        t.reference === ticket.reference
          ? {
              ...t,
              status: nextStatus,
              checkinStatus: 'Blocked',
              auditHistory: [
                ...t.auditHistory,
                { time: 'Just now', actor: 'Daniel Onwuegbule', action: `${nextStatus}: ${reason ?? 'Ops action'}` },
              ],
            }
          : t,
      ),
    )
    appendAuditLog({
      actor: 'Daniel Onwuegbule',
      role: 'Operations Manager',
      action: `${nextStatus} ticket ${ticket.reference}`,
      actionType: 'Update',
      module: 'Tickets',
      relatedRecord: ticket.reference,
      relatedEvent: ticket.eventTitle,
      ipOrDevice: 'PASS Ops Web',
      outcome: 'Success',
      context: reason ?? `${nextStatus} credential.`,
    })
    toast.success(`Ticket ${nextStatus.toLowerCase()}`, { description: ticket.reference })
  }

  function exportTicketsCsv() {
    downloadCsv(
      'pass-tickets-export.csv',
      ['Ticket Reference', 'Holder Name', 'Holder Email', 'Event', 'Organiser', 'Category', 'Order Reference', 'Issue Date', 'Ticket Status', 'Check-in Status'],
      filtered.map((t) => [
        t.reference,
        t.holderName,
        t.holderEmail,
        t.eventTitle,
        t.organiserName,
        t.category,
        t.orderReference,
        t.issueDate,
        t.status,
        t.checkinStatus,
      ]),
    )
    toast.success(`Exported ${filtered.length} tickets`)
  }

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-6 md:px-6 md:py-8 xl:px-8">
      <OpsPageHeader
        eyebrow="Ticketing · Access Credentials"
        title="Tickets"
        description="Manage individual digital QR access credentials separately from purchase orders and payment statuses."
        actions={
          <button
            type="button"
            onClick={exportTicketsCsv}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-[13px] font-semibold hover:bg-tonal"
          >
            <Download className="size-4" />
            Export tickets
          </button>
        }
      />

      <KpiGrid items={kpis} columns={7} />

      <Panel>
        <PanelHeader
          icon={Ticket}
          title="Ticket Directory"
          description={`${filtered.length} digital credentials`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SearchField
                value={query}
                onChange={(v) => {
                  setQuery(v)
                  setPage(0)
                }}
                placeholder="Ticket ref, holder, order ref…"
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
                label="Ticket status"
                value={statusFilter}
                onChange={(v) => {
                  setStatusFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All ticket statuses' },
                  ...ALL_TICKET_STATUSES.map((s) => ({ value: s, label: s })),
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
                  ...(['Checked in', 'Not checked in', 'Blocked'] as CheckinStatus[]).map((c) => ({
                    value: c,
                    label: c,
                  })),
                ]}
              />
            </div>
          }
        />

        <div className="mt-4 overflow-x-auto">
          {paged.length === 0 ? (
            <EmptyState icon={Ticket} title="No tickets match your filters" description="Clear filters to inspect all issued and reserved tickets." />
          ) : (
            <table className="w-full min-w-[1100px] text-left text-[13px]">
              <thead>
                <tr className="border-y border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                  <th className="px-5 py-2.5 font-medium">Ticket Ref</th>
                  <th className="px-3 py-2.5 font-medium">Holder</th>
                  <th className="px-3 py-2.5 font-medium">Event & Organiser</th>
                  <th className="px-3 py-2.5 font-medium">Category</th>
                  <th className="px-3 py-2.5 font-medium">Order Ref</th>
                  <th className="px-3 py-2.5 font-medium">Issued</th>
                  <th className="px-3 py-2.5 font-medium">Ticket Status</th>
                  <th className="px-3 py-2.5 font-medium">Check-in</th>
                  <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((t) => (
                  <tr
                    key={t.reference}
                    onClick={() => setSelectedRef(t.reference)}
                    className="cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-tonal"
                  >
                    <td className="px-5 py-3 font-mono text-xs text-foreground">{t.reference}</td>
                    <td className="px-3 py-3">
                      <span className="block font-medium">{t.holderName}</span>
                      <span className="block text-xs text-muted-foreground">{t.holderEmail}</span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="block max-w-[200px] truncate text-foreground">{t.eventTitle}</span>
                      <span className="block text-xs text-subtle">{t.organiserName}</span>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">{t.category}</td>
                    <td className="px-3 py-3 font-mono text-xs text-muted-foreground">{t.orderReference}</td>
                    <td className="px-3 py-3 whitespace-nowrap text-xs text-subtle">{t.issueDate}</td>
                    <td className="px-3 py-3">
                      <StatusPill tone={ticketTone(t.status)} dot>{t.status}</StatusPill>
                    </td>
                    <td className="px-3 py-3">
                      <StatusPill
                        tone={
                          t.checkinStatus === 'Checked in'
                            ? 'success'
                            : t.checkinStatus === 'Blocked'
                              ? 'error'
                              : 'neutral'
                        }
                      >
                        {t.checkinStatus}
                      </StatusPill>
                    </td>
                    <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:bg-tonal hover:text-foreground">
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          <DropdownMenuItem onClick={() => setSelectedRef(t.reference)}>
                            <Eye /> View digital ticket
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setIntent({ orderRef: t.orderReference })
                              router.push('/orders')
                            }}
                          >
                            <ReceiptText /> View associated order
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={t.status === 'Pending' || t.status === 'Reserved'}
                            onClick={() =>
                              toast.success('Ticket pass re-sent', { description: `${t.reference} → ${t.holderEmail}` })
                            }
                          >
                            <Mail /> Resend ticket
                          </DropdownMenuItem>
                          {['Paid', 'Issued'].includes(t.status) && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem variant="destructive" onClick={() => setConfirmAction({ kind: 'revoke', ticket: t })}>
                                <ShieldX /> Revoke ticket
                              </DropdownMenuItem>
                              <DropdownMenuItem variant="destructive" onClick={() => setConfirmAction({ kind: 'cancel', ticket: t })}>
                                <Ban /> Cancel ticket
                              </DropdownMenuItem>
                            </>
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

      {/* Digital PASS Ticket Detail Drawer */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelectedRef(null)}>
        <DialogContent variant="drawer">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-subtle">{selected.reference}</span>
                  <StatusPill tone={ticketTone(selected.status)} dot>{selected.status}</StatusPill>
                  <StatusPill tone={selected.paymentStatus === 'Successful' ? 'success' : 'warning'}>
                    Payment: {selected.paymentStatus}
                  </StatusPill>
                </div>
                <DialogTitle className="mt-2">{selected.eventTitle}</DialogTitle>
                <DialogDescription>
                  {selected.category} · Issued {selected.issueDate}
                </DialogDescription>
              </DialogHeader>

              <DialogBody className="flex flex-col gap-5">
                {/* PASS Branded Digital Ticket Preview */}
                <div className="overflow-hidden rounded-2xl border border-border bg-[#14171C] text-[#F6F4EE] shadow-soft">
                  <div className="flex items-center justify-between border-b border-[#2A2F37] px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <PassMark className="size-7" />
                      <div>
                        <p className="font-display text-sm font-extrabold tracking-tight">PASS</p>
                        <p className="text-[10px] uppercase tracking-[0.18em] text-[#8A8F98]">
                          Digital Entry Credential
                        </p>
                      </div>
                    </div>
                    <span className="rounded-md bg-[#C8F53C] px-2.5 py-0.5 font-display text-[11px] font-bold text-[#14171C]">
                      {selected.category}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-5 p-5 sm:flex-row sm:justify-between">
                    <div className="flex flex-col gap-2 text-xs">
                      <p className="font-display text-base font-bold text-[#F6F4EE]">
                        {selected.eventTitle}
                      </p>
                      <p className="text-[#8A8F98]">Holder: {selected.holderName}</p>
                      <p className="font-mono text-[11px] text-[#C8F53C]">Ref: {selected.reference}</p>
                      <p className="text-[11px] text-[#8A8F98]">
                        QR encodes signed token only — zero personal data embedded.
                      </p>
                    </div>
                    <QrCredentialMatrix credentialToken={selected.credentialToken} size={120} />
                  </div>
                </div>

                {selected.status === 'Reserved' && (
                  <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-warning">
                    This credential is currently <strong>Reserved</strong> while order {selected.orderReference} payment is Pending. It cannot be admitted at a gate until payment settles.
                  </div>
                )}

                <dl className="grid gap-3 sm:grid-cols-2">
                  <DetailKv label="Ticket Holder" value={selected.holderName} />
                  <DetailKv label="Holder Email & Phone" value={`${selected.holderEmail} · ${selected.holderPhone}`} />
                  <DetailKv label="Associated Order" value={selected.orderReference} mono />
                  <DetailKv label="Organiser" value={selected.organiserName} />
                  <DetailKv label="Scanner / Gate" value={selected.scannerId ? `${selected.scannerId} · ${selected.gateName}` : 'Not scanned yet'} />
                  <DetailKv label="Check-in Status" value={selected.checkinStatus} />
                </dl>

                <div className="rounded-xl border border-border p-4">
                  <p className="font-display text-sm font-bold">Check-in History</p>
                  {selected.checkinHistory.length === 0 ? (
                    <p className="mt-2 text-xs text-muted-foreground">No gate scan attempts recorded yet.</p>
                  ) : (
                    <ul className="mt-2 flex flex-col gap-2 text-xs">
                      {selected.checkinHistory.map((h, i) => (
                        <li key={i} className="flex justify-between rounded-lg bg-tonal px-3 py-2">
                          <span>{h.gate} ({h.scanner}) · {h.outcome}</span>
                          <span className="text-subtle tabular">{h.time}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-border p-4">
                  <p className="font-display text-sm font-bold">Ticket Audit History</p>
                  <ul className="mt-2 flex flex-col gap-1.5 text-xs">
                    {selected.auditHistory.map((a, i) => (
                      <li key={i} className="flex justify-between text-muted-foreground">
                        <span><strong className="text-foreground">{a.actor}:</strong> {a.action}</span>
                        <span className="text-subtle">{a.time}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </DialogBody>

              <DialogFooter className="justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setIntent({ orderRef: selected.orderReference })
                    setSelectedRef(null)
                    router.push('/orders')
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
                >
                  <ReceiptText className="size-3.5" /> View order
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={selected.status === 'Pending' || selected.status === 'Reserved'}
                    onClick={() => toast.success('Digital ticket re-sent', { description: selected.holderEmail })}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal disabled:opacity-40"
                  >
                    <Mail className="size-3.5" /> Resend ticket
                  </button>
                  {['Paid', 'Issued'].includes(selected.status) && (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'cancel', ticket: selected })}
                        className="inline-flex h-9 items-center rounded-lg border border-error/40 bg-error/10 px-3 text-xs font-semibold text-error hover:bg-error/20"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'revoke', ticket: selected })}
                        className="inline-flex h-9 items-center rounded-lg bg-error px-3.5 text-xs font-semibold text-white hover:bg-error/90"
                      >
                        Revoke
                      </button>
                    </>
                  )}
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmAction}
        onOpenChange={(o) => !o && setConfirmAction(null)}
        title={`${confirmAction?.kind === 'revoke' ? 'Revoke' : 'Cancel'} ticket ${confirmAction?.ticket.reference ?? ''}?`}
        description="This immediately invalidates the QR credential so gate scanners will reject entry. This action is audited."
        tone="danger"
        confirmLabel={confirmAction?.kind === 'revoke' ? 'Revoke Credential' : 'Cancel Ticket'}
        requireReason
        onConfirm={handleConfirmAction}
      />
    </div>
  )
}
