'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Download,
  ExternalLink,
  LayoutGrid,
  List,
  Loader2,
  Plus,
} from 'lucide-react'
import { toast } from 'sonner'
import { Panel, PanelHeader, StatusPill, type StatusTone } from '@/components/dashboard/panel'
import {
  DetailKv,
  FilterSelect,
  FormField,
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
import { downloadCsv } from '@/lib/export'
import { formatNaira, formatNumber } from '@/lib/format'
import type { CommandEventStatus, EventType, EventVisibility } from '@/lib/command-types'
import { cn } from '@/lib/utils'
import { useCommand } from './command-provider'
import { EventCredentialsCard, type GeneratedEventCredentials } from './event-credentials-card'

const ALL_STATUSES: CommandEventStatus[] = [
  'Draft',
  'Created',
  'Setup',
  'Pending Publication',
  'Published',
  'On Sale',
  'Sold Out',
  'Live',
  'Completed',
  'Cancelled',
  'Archived',
]

function statusTone(s: CommandEventStatus): StatusTone {
  if (s === 'Live' || s === 'On Sale' || s === 'Published') return 'lime'
  if (s === 'Completed') return 'success'
  if (s === 'Cancelled' || s === 'Sold Out') return 'error'
  if (s === 'Pending Publication' || s === 'Setup') return 'warning'
  return 'neutral'
}

export function CommandEvents({ initialEventId }: { initialEventId?: string } = {}) {
  const { data, refresh, prefillEnquiryId, setPrefillEnquiryId } = useCommand()
  const searchParams = useSearchParams()

  const [query, setQuery] = useState(searchParams.get('q') ?? '')
  const [statusFilter, setStatusFilter] = useState('All')
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list')
  const [selectedEventId, setSelectedEventId] = useState<string | null>(initialEventId ?? null)
  const [detailTab, setDetailTab] = useState<
    'overview' | 'info' | 'account' | 'ticketing' | 'orders' | 'attendees' | 'checkin' | 'finance' | 'reports' | 'activity'
  >('overview')

  const [wizardOpen, setWizardOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [createdCredentials, setCreatedCredentials] = useState<GeneratedEventCredentials | null>(null)
  const [detailCredentials, setDetailCredentials] = useState<GeneratedEventCredentials | null>(null)

  const [form, setForm] = useState({
    sourceEnquiryId: undefined as string | undefined,
    clientName: '',
    clientContactName: '',
    clientEmail: '',
    clientPhone: '',
    clientNotes: '',
    name: '',
    description: '',
    category: 'Business',
    poster: '/events/business-summit.png',
    eventType: 'Physical' as EventType,
    visibility: 'Public' as EventVisibility,
    venue: '',
    address: '',
    city: 'Port Harcourt',
    state: 'Rivers State',
    country: 'Nigeria',
    capacity: 1000,
    startAt: '2027-05-15T10:00',
    endAt: '2027-05-15T18:00',
    salesOpenAt: '2027-01-01T00:00',
    salesCloseAt: '2027-05-15T09:00',
    timezone: 'Africa/Lagos',
    opsContactName: '',
    opsContactEmail: '',
    opsContactPhone: '',
  })

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setStep(0)
      setWizardOpen(true)
    }
  }, [searchParams])

  useEffect(() => {
    if (prefillEnquiryId && data) {
      const enq = data.enquiries.find((e) => e.id === prefillEnquiryId)
      if (enq) {
        setForm((prev) => ({
          ...prev,
          sourceEnquiryId: enq.id,
          clientName: enq.organisation,
          clientContactName: enq.clientName,
          clientEmail: enq.email,
          clientPhone: enq.phone,
          clientNotes: `Converted from ${enq.reference}. ${enq.requirements}`,
          name: enq.proposedEvent,
          category: enq.category,
          venue: enq.eventLocation,
          capacity: enq.estimatedAttendance,
          startAt: `${enq.eventDate}T10:00`,
          endAt: `${enq.eventDate}T18:00`,
          opsContactName: enq.clientName,
          opsContactEmail: enq.email,
          opsContactPhone: enq.phone,
        }))
        setStep(0)
        setWizardOpen(true)
      }
      setPrefillEnquiryId(null)
    }
  }, [prefillEnquiryId, data, setPrefillEnquiryId])

  const filtered = useMemo(() => {
    if (!data) return []
    const q = query.trim().toLowerCase()
    return data.events.filter((ev) => {
      if (statusFilter !== 'All' && ev.status !== statusFilter) return false
      if (!q) return true
      const client = data.clientRecords.find((c) => c.id === ev.clientId)
      return (
        ev.name.toLowerCase().includes(q) ||
        ev.eventCode.toLowerCase().includes(q) ||
        ev.venue.toLowerCase().includes(q) ||
        (client?.name ?? '').toLowerCase().includes(q)
      )
    })
  }, [data, query, statusFilter])

  if (!data) return null

  const selected = selectedEventId ? data.events.find((e) => e.id === selectedEventId) ?? null : null

  async function handleCreateEvent() {
    setSubmitting(true)
    try {
      const res = await fetch('/api/command/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceEnquiryId: form.sourceEnquiryId,
          client: {
            name: form.clientName,
            contactName: form.clientContactName,
            email: form.clientEmail,
            phone: form.clientPhone,
            notes: form.clientNotes,
          },
          event: {
            name: form.name,
            description: form.description,
            category: form.category,
            poster: form.poster,
            eventType: form.eventType,
            visibility: form.visibility,
            venue: form.venue,
            address: form.address,
            city: form.city,
            state: form.state,
            country: form.country,
            capacity: form.capacity,
            startAt: form.startAt,
            endAt: form.endAt,
            salesOpenAt: form.salesOpenAt,
            salesCloseAt: form.salesCloseAt,
            timezone: form.timezone,
          },
          opsContact: {
            name: form.opsContactName,
            email: form.opsContactEmail,
            phone: form.opsContactPhone,
          },
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'Could not create event.')
        setSubmitting(false)
        return
      }
      setCreatedCredentials(json.credentials ?? null)
      toast.success(`Created ${json.event.eventCode} & Event Account`)
      await refresh()
    } catch {
      toast.error('Network error while creating event.')
    } finally {
      setSubmitting(false)
    }
  }

  async function updateEventStatus(eventId: string, status: CommandEventStatus) {
    const res = await fetch(`/api/command/events/${eventId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    if (res.ok) {
      toast.success(`Event status updated to ${status}`)
      await refresh()
    } else {
      toast.error('Could not update event status.')
    }
  }

  async function accountAction(accountId: string, action: string) {
    const res = await fetch(`/api/command/event-accounts/${accountId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    const json = await res.json()
    if (res.ok) {
      toast.success(json.message)
      if (json.credentials) {
        setDetailCredentials(json.credentials)
      }
      await refresh()
    } else {
      toast.error(json.error || 'Action failed.')
    }
  }

  if (selected) {
    const client = data.clientRecords.find((c) => c.id === selected.clientId)
    const account = data.eventAccounts.find((a) => a.eventId === selected.id)
    const tiers = data.ticketTypes.filter((t) => t.eventId === selected.id)
    const evOrders = data.orders.filter((o) => o.eventId === selected.id)
    const evPayments = data.payments.filter((p) => p.eventId === selected.id)
    const evAttendees = data.attendees.filter((a) => a.eventId === selected.id)
    const evSettlements = data.settlements.filter((s) => s.eventId === selected.id)
    const evAudit = data.auditLogs.filter((l) => l.eventId === selected.id)
    const sold = tiers.reduce((s, t) => s + t.sold, 0)
    const gross = tiers.reduce((s, t) => s + t.sold * t.priceNgn, 0)

    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedEventId(null)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
          >
            <ArrowLeft className="size-4" /> Back to Events
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              label="Change event status"
              value={selected.status}
              onChange={(v) => updateEventStatus(selected.id, v as CommandEventStatus)}
              options={ALL_STATUSES.map((s) => ({ value: s, label: `Status: ${s}` }))}
            />
            <Link
              href={`/workspace/${selected.id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime hover:bg-lime/85"
            >
              Open Operations Workspace <ExternalLink className="size-3.5" />
            </Link>
          </div>
        </div>

        <Panel className="p-5">
          <div className="flex flex-col gap-5 md:flex-row">
            <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl border border-border md:w-64">
              <Image src={selected.poster} alt={selected.name} fill className="object-cover" />
            </div>
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-subtle">{selected.eventCode}</span>
                <StatusPill tone={statusTone(selected.status)} dot>{selected.status}</StatusPill>
                <StatusPill tone="neutral">{selected.visibility}</StatusPill>
              </div>
              <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight">{selected.name}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{selected.description}</p>
              <dl className="mt-4 grid gap-3 sm:grid-cols-3">
                <DetailKv label="Internal Client Record" value={client?.name ?? '—'} />
                <DetailKv label="Tickets Sold / Capacity" value={`${formatNumber(sold)} / ${formatNumber(selected.capacity)}`} />
                <DetailKv label="Gross Revenue" value={gross === 0 ? 'Free Entry' : formatNaira(gross)} />
              </dl>
            </div>
          </div>
          <div className="mt-5">
            <SectionTabs
              value={detailTab}
              onChange={setDetailTab}
              tabs={[
                { id: 'overview', label: 'Overview' },
                { id: 'info', label: 'Event Information' },
                { id: 'account', label: 'Operations Account' },
                { id: 'ticketing', label: 'Ticketing', badge: tiers.length },
                { id: 'orders', label: 'Orders & Payments', badge: evOrders.length },
                { id: 'attendees', label: 'Attendees', badge: evAttendees.length },
                { id: 'checkin', label: 'Check-in' },
                { id: 'finance', label: 'Finance', badge: evSettlements.length },
                { id: 'reports', label: 'Reports' },
                { id: 'activity', label: 'Activity', badge: evAudit.length },
              ]}
            />
          </div>
        </Panel>

        <Panel className="p-5">
          {detailTab === 'overview' && (
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <DetailKv label="Venue" value={`${selected.venue}, ${selected.city}`} />
              <DetailKv label="Event Type" value={selected.eventType} />
              <DetailKv label="Timezone" value={selected.timezone} />
              <DetailKv label="Event Account" value={account ? `${account.accountCode} (${account.status})` : 'Not linked'} mono />
            </dl>
          )}
          {detailTab === 'info' && (
            <dl className="grid gap-3 sm:grid-cols-2">
              <DetailKv label="Address" value={`${selected.address}, ${selected.city}, ${selected.state}, ${selected.country}`} />
              <DetailKv label="Start / End" value={`${selected.startAt.slice(0, 16).replace('T', ' ')} → ${selected.endAt.slice(0, 16).replace('T', ' ')}`} />
              <DetailKv label="Sales Open / Close" value={`${selected.salesOpenAt.slice(0, 10)} → ${selected.salesCloseAt.slice(0, 10)}`} />
              <DetailKv label="Client Contact (Internal Only)" value={`${client?.contactName ?? ''} · ${client?.email ?? ''}`} />
            </dl>
          )}
          {detailTab === 'account' && account && (
            <div className="flex flex-col gap-4">
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <DetailKv label="Account ID" value={account.accountCode} mono />
                <DetailKv label="Login Identifier" value={account.loginIdentifier} mono />
                <DetailKv label="Status" value={account.status} />
                <DetailKv label="Designated Ops Contact" value={account.designatedContactName} />
                <DetailKv label="Contact Email" value={account.designatedContactEmail} />
                <DetailKv label="Failed Logins" value={account.failedLoginAttempts} />
              </dl>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => accountAction(account.id, 'regenerate_password')} className="h-9 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime hover:bg-lime/85">
                  Regenerate Password
                </button>
                <button type="button" onClick={() => accountAction(account.id, 'revoke_sessions')} className="h-9 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-tonal">
                  Revoke Sessions
                </button>
                {account.status === 'Active' ? (
                  <button type="button" onClick={() => accountAction(account.id, 'suspend')} className="h-9 rounded-lg bg-error/10 px-3 text-xs font-semibold text-error">
                    Suspend Account
                  </button>
                ) : (
                  <button type="button" onClick={() => accountAction(account.id, 'activate')} className="h-9 rounded-lg bg-lime px-3 text-xs font-semibold text-on-lime">
                    Reactivate Account
                  </button>
                )}
              </div>
              {detailCredentials && detailCredentials.accountId === account.id && (
                <EventCredentialsCard credentials={detailCredentials} onRegenerated={setDetailCredentials} />
              )}
              <p className="text-[11px] text-subtle">
                Previously issued passwords cannot be retrieved because only a secure hash is stored. Use <strong>Regenerate Password</strong> to issue a replacement.
              </p>
            </div>
          )}
          {detailTab === 'ticketing' && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {tiers.map((t) => (
                <div key={t.id} className="rounded-xl border border-border bg-tonal/50 p-4 text-xs">
                  <p className="font-display text-sm font-bold">{t.name}</p>
                  <p className="mt-1 font-semibold tabular">{t.priceNgn === 0 ? 'Free' : formatNaira(t.priceNgn)}</p>
                  <p className="mt-1 text-muted-foreground tabular">{formatNumber(t.sold)} / {formatNumber(t.capacity)} sold</p>
                </div>
              ))}
              {tiers.length === 0 && <p className="text-xs text-muted-foreground">No ticket types configured yet inside Operations workspace.</p>}
            </div>
          )}
          {detailTab === 'orders' && (
            <p className="text-xs text-muted-foreground">{evOrders.length} orders · {evPayments.length} payment gateway transactions recorded for this event.</p>
          )}
          {detailTab === 'attendees' && (
            <p className="text-xs text-muted-foreground">{evAttendees.length} attendee record(s) scoped strictly to {selected.eventCode}.</p>
          )}
          {detailTab === 'checkin' && (
            <p className="text-xs text-muted-foreground">{evAttendees.filter((a) => a.checkedIn).length} of {evAttendees.length} registered attendees checked in.</p>
          )}
          {detailTab === 'finance' && (
            <div className="flex flex-col gap-2 text-xs">
              {evSettlements.map((s) => (
                <div key={s.id} className="flex justify-between rounded-xl border border-border bg-tonal/50 p-3">
                  <span className="font-mono font-semibold">{s.reference}</span>
                  <span>{formatNaira(s.netPayableNgn)} net · <strong>{s.status}</strong></span>
                </div>
              ))}
              {evSettlements.length === 0 && <p className="text-muted-foreground">No settlements generated yet.</p>}
            </div>
          )}
          {detailTab === 'reports' && (
            <button
              type="button"
              onClick={() => downloadCsv(`${selected.eventCode}-report.csv`, ['Tier', 'Price (NGN)', 'Sold', 'Capacity'], tiers.map((t) => [t.name, t.priceNgn, t.sold, t.capacity]))}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime"
            >
              <Download className="size-3.5" /> Export Event CSV
            </button>
          )}
          {detailTab === 'activity' && (
            <ul className="flex flex-col gap-2 text-xs">
              {evAudit.map((l) => (
                <li key={l.id} className="rounded-lg border border-border bg-tonal/40 px-3 py-2">
                  <strong>{l.action}</strong> — {l.actor} ({new Date(l.timestamp).toLocaleString('en-GB', { timeZone: 'Africa/Lagos' })})
                </li>
              ))}
              {evAudit.length === 0 && <p className="text-muted-foreground">No audit entries for this event yet.</p>}
            </ul>
          )}
        </Panel>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <OpsPageHeader
        eyebrow="PASS Command · Event Provisioning"
        title="Events"
        description="Every event created automatically generates a unique Event ID, one Event-Owned Account, and an isolated PASS Operations workspace."
        actions={
          <>
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  'pass-events.csv',
                  ['Event ID', 'Name', 'Category', 'Venue', 'Status', 'Capacity'],
                  filtered.map((e) => [e.eventCode, e.name, e.category, e.venue, e.status, e.capacity]),
                )
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
            >
              <Download className="size-3.5" /> Export
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatedCredentials(null)
                setStep(0)
                setWizardOpen(true)
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime hover:bg-lime/85"
            >
              <Plus className="size-4" /> Create Event
            </button>
          </>
        }
      />

      <Panel>
        <PanelHeader
          icon={CalendarDays}
          title="Events Directory"
          description={`${filtered.length} events`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SearchField value={query} onChange={setQuery} placeholder="Search event, ID, client…" className="w-56" />
              <FilterSelect
                label="Status"
                value={statusFilter}
                onChange={setStatusFilter}
                options={[{ value: 'All', label: 'All statuses' }, ...ALL_STATUSES.map((s) => ({ value: s, label: s }))]}
              />
              <div className="flex rounded-lg border border-border bg-tonal p-0.5">
                <button type="button" onClick={() => setViewMode('list')} className={cn('rounded p-1.5', viewMode === 'list' && 'bg-surface shadow-soft')}>
                  <List className="size-4" />
                </button>
                <button type="button" onClick={() => setViewMode('grid')} className={cn('rounded p-1.5', viewMode === 'grid' && 'bg-surface shadow-soft')}>
                  <LayoutGrid className="size-4" />
                </button>
              </div>
            </div>
          }
        />

        {viewMode === 'list' ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-[13px]">
              <thead>
                <tr className="border-y border-border text-[11px] uppercase tracking-wider text-subtle">
                  <th className="px-5 py-2.5 font-medium">Event &amp; ID</th>
                  <th className="px-3 py-2.5 font-medium">Client Record</th>
                  <th className="px-3 py-2.5 font-medium">Category</th>
                  <th className="px-3 py-2.5 font-medium">Venue</th>
                  <th className="px-3 py-2.5 font-medium">Date</th>
                  <th className="px-3 py-2.5 font-medium">Event Status</th>
                  <th className="px-3 py-2.5 font-medium">Account Status</th>
                  <th className="px-3 py-2.5 text-right font-medium">Sold</th>
                  <th className="px-3 py-2.5 text-right font-medium">Revenue</th>
                  <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((ev) => {
                  const client = data.clientRecords.find((c) => c.id === ev.clientId)
                  const acc = data.eventAccounts.find((a) => a.eventId === ev.id)
                  const tiers = data.ticketTypes.filter((t) => t.eventId === ev.id)
                  const sold = tiers.reduce((s, t) => s + t.sold, 0)
                  const rev = tiers.reduce((s, t) => s + t.sold * t.priceNgn, 0)
                  return (
                    <tr
                      key={ev.id}
                      onClick={() => setSelectedEventId(ev.id)}
                      className="cursor-pointer border-b border-border last:border-0 hover:bg-tonal"
                    >
                      <td className="px-5 py-3">
                        <span className="block font-semibold text-foreground">{ev.name}</span>
                        <span className="font-mono text-[11px] text-subtle">{ev.eventCode}</span>
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">{client?.name ?? '—'}</td>
                      <td className="px-3 py-3 text-muted-foreground">{ev.category}</td>
                      <td className="max-w-[160px] truncate px-3 py-3 text-muted-foreground">{ev.venue}</td>
                      <td className="px-3 py-3 whitespace-nowrap text-xs text-muted-foreground tabular">{ev.startAt.slice(0, 10)}</td>
                      <td className="px-3 py-3"><StatusPill tone={statusTone(ev.status)} dot>{ev.status}</StatusPill></td>
                      <td className="px-3 py-3">
                        <StatusPill tone={acc?.status === 'Active' ? 'success' : acc?.status === 'Invitation Pending' ? 'warning' : 'neutral'}>
                          {acc?.status ?? 'Pending'}
                        </StatusPill>
                      </td>
                      <td className="px-3 py-3 text-right font-display font-bold tabular">{formatNumber(sold)}</td>
                      <td className="px-3 py-3 text-right font-display font-bold tabular">{rev === 0 ? 'Free' : formatNaira(rev)}</td>
                      <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <Link href={`/workspace/${ev.id}`} className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-semibold hover:bg-lime hover:text-on-lime">
                          Workspace <ExternalLink className="size-3" />
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedEventId(ev.id)}
                className="flex flex-col overflow-hidden rounded-xl border border-border bg-tonal/40 text-left transition-colors hover:border-brand"
              >
                <div className="relative aspect-[16/9] w-full">
                  <Image src={ev.poster} alt={ev.name} fill className="object-cover" />
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-subtle">{ev.eventCode}</span>
                    <StatusPill tone={statusTone(ev.status)}>{ev.status}</StatusPill>
                  </div>
                  <p className="mt-1.5 font-display text-sm font-bold text-foreground">{ev.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{ev.venue} · {ev.city}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </Panel>

      {/* 4-Step Create Event Wizard */}
      <Dialog open={wizardOpen} onOpenChange={setWizardOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{createdCredentials ? 'Event Provisioned Successfully' : 'Create Event'}</DialogTitle>
            <DialogDescription>
              {createdCredentials
                ? 'Event ID, Event-Owned Account, Operations Workspace, and temporary credentials were generated automatically.'
                : `Step ${step + 1} of 4 — ${['Client Information (Internal Record)', 'Event Information', 'Operations Contact', 'Review & Create'][step]}`}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="flex flex-col gap-4">
            {createdCredentials ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-2 rounded-xl border border-success/30 bg-success/10 p-3.5 text-xs font-medium text-success">
                  <CheckCircle2 className="size-4 shrink-0" />
                  Event and isolated Event-Owned Account created atomically. No organiser/client login was created.
                </div>
                <EventCredentialsCard
                  credentials={createdCredentials}
                  onRegenerated={setCreatedCredentials}
                />
              </div>
            ) : step === 0 ? (
              <div className="grid gap-3.5 sm:grid-cols-2">
                <p className="sm:col-span-2 rounded-lg border border-border bg-tonal/60 px-3 py-2 text-xs text-muted-foreground">
                  Creates an <strong>internal client record only</strong>. Clients do not get accounts, logins, or dashboards.
                </p>
                <FormField label="Client / organisation name" required>
                  <input type="text" value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} className={fieldInputClass} />
                </FormField>
                <FormField label="Contact person's name" required>
                  <input type="text" value={form.clientContactName} onChange={(e) => setForm({ ...form, clientContactName: e.target.value })} className={fieldInputClass} />
                </FormField>
                <FormField label="Client email" required>
                  <input type="email" value={form.clientEmail} onChange={(e) => setForm({ ...form, clientEmail: e.target.value })} className={fieldInputClass} />
                </FormField>
                <FormField label="Phone number">
                  <input type="tel" value={form.clientPhone} onChange={(e) => setForm({ ...form, clientPhone: e.target.value })} className={fieldInputClass} />
                </FormField>
                <div className="sm:col-span-2">
                  <FormField label="Internal notes">
                    <textarea rows={2} value={form.clientNotes} onChange={(e) => setForm({ ...form, clientNotes: e.target.value })} className={fieldTextareaClass} />
                  </FormField>
                </div>
              </div>
            ) : step === 1 ? (
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <FormField label="Event name" required>
                    <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={fieldInputClass} />
                  </FormField>
                </div>
                <FormField label="Category">
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={fieldInputClass}>
                    <option>Business</option><option>Music</option><option>Technology</option><option>Faith</option><option>Sports</option>
                  </select>
                </FormField>
                <FormField label="Event type">
                  <select value={form.eventType} onChange={(e) => setForm({ ...form, eventType: e.target.value as EventType })} className={fieldInputClass}>
                    <option>Physical</option><option>Virtual</option><option>Hybrid</option>
                  </select>
                </FormField>
                <FormField label="Visibility">
                  <select value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value as EventVisibility })} className={fieldInputClass}>
                    <option>Public</option><option>Private</option>
                  </select>
                </FormField>
                <FormField label="Capacity">
                  <input type="number" min={1} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} className={fieldInputClass} />
                </FormField>
                <FormField label="Venue" required>
                  <input type="text" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} className={fieldInputClass} />
                </FormField>
                <FormField label="City / State">
                  <input type="text" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={fieldInputClass} />
                </FormField>
                <FormField label="Start date & time" required>
                  <input type="datetime-local" value={form.startAt} onChange={(e) => setForm({ ...form, startAt: e.target.value })} className={fieldInputClass} />
                </FormField>
                <FormField label="End date & time">
                  <input type="datetime-local" value={form.endAt} onChange={(e) => setForm({ ...form, endAt: e.target.value })} className={fieldInputClass} />
                </FormField>
                <div className="sm:col-span-2">
                  <FormField label="Description">
                    <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={fieldTextareaClass} />
                  </FormField>
                </div>
              </div>
            ) : step === 2 ? (
              <div className="grid gap-3.5 sm:grid-cols-2">
                <p className="sm:col-span-2 rounded-lg border border-brand/30 bg-lime/15 px-3 py-2 text-xs text-foreground">
                  This designated contact receives the single-use activation link for the <strong>event-owned account</strong>. The account belongs strictly to this event.
                </p>
                <FormField label="Designated contact name" required>
                  <input type="text" value={form.opsContactName} onChange={(e) => setForm({ ...form, opsContactName: e.target.value })} className={fieldInputClass} />
                </FormField>
                <FormField label="Contact email address" required>
                  <input type="email" value={form.opsContactEmail} onChange={(e) => setForm({ ...form, opsContactEmail: e.target.value })} className={fieldInputClass} />
                </FormField>
                <FormField label="Phone number">
                  <input type="tel" value={form.opsContactPhone} onChange={(e) => setForm({ ...form, opsContactPhone: e.target.value })} className={fieldInputClass} />
                </FormField>
              </div>
            ) : (
              <dl className="grid gap-3 sm:grid-cols-2">
                <DetailKv label="Client (Internal)" value={`${form.clientName} (${form.clientContactName})`} />
                <DetailKv label="Event Name" value={form.name} />
                <DetailKv label="Venue & Timezone" value={`${form.venue}, ${form.city} · ${form.timezone}`} />
                <DetailKv label="Type / Visibility" value={`${form.eventType} / ${form.visibility}`} />
                <DetailKv label="Capacity" value={formatNumber(form.capacity)} />
                <DetailKv label="Operations Contact" value={`${form.opsContactName} (${form.opsContactEmail})`} />
              </dl>
            )}
          </DialogBody>

          <DialogFooter className="justify-between">
            {createdCredentials ? (
              <button type="button" onClick={() => setWizardOpen(false)} className="ml-auto h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">
                Done
              </button>
            ) : (
              <>
                <button type="button" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))} className="h-9 rounded-lg border border-border px-3.5 text-xs font-medium disabled:opacity-40">
                  Previous
                </button>
                {step < 3 ? (
                  <button type="button" onClick={() => setStep((s) => s + 1)} className="h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">
                    Next
                  </button>
                ) : (
                  <button type="button" disabled={submitting} onClick={handleCreateEvent} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime disabled:opacity-60">
                    {submitting && <Loader2 className="size-3.5 animate-spin" />}
                    Create Event &amp; Provision Account
                  </button>
                )}
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
