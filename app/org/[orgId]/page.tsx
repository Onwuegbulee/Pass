'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  History,
  LayoutGrid,
  Loader2,
  LogOut,
  Plus,
  QrCode,
  RefreshCcw,
  Scale,
  Send,
  Settings,
  Share2,
  ShoppingBag,
  Ticket,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { PassLogo } from '@/components/layout/pass-logo'
import { ThemeSwitcher } from '@/components/theme/theme-switcher'
import { Panel, PanelHeader, StatusPill } from '@/components/dashboard/panel'

function SectionCard({
  title,
  subtitle,
  action,
  children,
}: {
  title: string
  subtitle?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Panel>
      <PanelHeader title={title} description={subtitle} actions={action} />
      <div className="p-5 pt-4">{children}</div>
    </Panel>
  )
}
import { cn } from '@/lib/utils'
import type {
  CommandAttendee,
  CommandAuditLog,
  CommandCheckIn,
  CommandDispute,
  CommandEvent,
  CommandGate,
  CommandOrder,
  CommandPayment,
  CommandRefund,
  CommandSettlement,
  CommandTicket,
  Organisation,
  TicketTypeRecord,
} from '@/lib/command-types'

interface OrgPayload {
  organisation: Organisation
  account: {
    id: string
    accountCode: string
    username: string
    status: string
    lastLoginAt: string | null
  } | null
  isSuperAdminOverride: boolean
  totals: {
    totalEvents: number
    liveEvents: number
    ticketsSold: number
    ticketsCapacity: number
    grossRevenueNgn: number
    netRevenueNgn: number
    totalOrders: number
    totalAttendees: number
    totalCheckIns: number
    openDisputes: number
    totalRefundsNgn: number
  }
  events: CommandEvent[]
  ticketTypes: TicketTypeRecord[]
  tickets: CommandTicket[]
  orders: CommandOrder[]
  payments: CommandPayment[]
  refunds: CommandRefund[]
  attendees: CommandAttendee[]
  gates: CommandGate[]
  checkIns: CommandCheckIn[]
  disputes: CommandDispute[]
  settlements: CommandSettlement[]
  financeByEvent: Record<
    string,
    {
      grossSalesNgn: number
      serviceFeeNgn: number
      gatewayFeeNgn: number
      refundsNgn: number
      netRevenueNgn: number
    }
  >
  notifications: { id: string; title: string; body: string; createdAt: string; level: 'info' | 'warning' }[]
  activityLogs: CommandAuditLog[]
}

const ORG_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'profile', label: 'Organisation Profile', icon: Building2 },
  { id: 'events', label: 'Events', icon: CalendarDays },
  { id: 'ticketing', label: 'Ticketing', icon: Ticket },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'attendees', label: 'Attendees', icon: Users },
  { id: 'checkin', label: 'Check-in & Access', icon: QrCode },
  { id: 'disputes', label: 'Disputes', icon: Scale },
  { id: 'refunds', label: 'Refunds', icon: RefreshCcw },
  { id: 'finance', label: 'Finance', icon: Wallet },
  { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'activity', label: 'Activity Logs', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
] as const

type TabId = (typeof ORG_TABS)[number]['id']

function formatNgn(amount: number) {
  return `₦${amount.toLocaleString('en-NG')}`
}

export default function OrganisationDashboardPage() {
  const params = useParams<{ orgId: string }>()
  const router = useRouter()
  const orgId = params?.orgId ?? ''

  const [data, setData] = useState<OrgPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState<TabId>('overview')
  const [selectedEventId, setSelectedEventId] = useState<string>('all')

  // Create Event modal state (inside the organisation dashboard)
  const [createEventOpen, setCreateEventOpen] = useState(false)
  const [creatingEvent, setCreatingEvent] = useState(false)
  const [evForm, setEvForm] = useState({
    name: '',
    category: 'Business',
    eventType: 'Physical',
    description: '',
    websiteUrl: '',
    startDate: '',
    startTime: '09:00',
    endDate: '',
    endTime: '17:00',
    salesOpenAt: new Date().toISOString().slice(0, 10),
    salesCloseAt: '',
    venue: '',
    address: '',
    city: 'Port Harcourt',
    state: 'Rivers State',
    locationDetails: '',
    expectedAttendance: '500',
    capacity: '500',
    objectives: '',
    requirements: '',
    operationalRequirements: '',
    feasibilityAssessment: '',
    readinessStatus: 'In Review',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    contactResponsibility: 'Event Day Coordination',
    tier1Name: 'Regular',
    tier1Price: '10000',
    tier1Cap: '400',
    tier2Name: 'VIP',
    tier2Price: '30000',
    tier2Cap: '100',
  })

  // Check-in & ticket tier forms
  const [qrInput, setQrInput] = useState('')
  const [gateInput, setGateInput] = useState('Main Gate')
  const [newTier, setNewTier] = useState({ name: '', priceNgn: '0', capacity: '100' })
  const [newDispute, setNewDispute] = useState({ customerName: '', customerEmail: '', subject: '', description: '' })
  const [settingsNotes, setSettingsNotes] = useState('')
  const [performedByStaff, setPerformedByStaff] = useState('')

  const loadData = useCallback(async () => {
    if (!orgId) return
    try {
      const res = await fetch(`/api/org/${encodeURIComponent(orgId)}`, { cache: 'no-store' })
      if (res.status === 401) {
        router.replace('/login')
        return
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        setError(body.error || 'Unable to load organisation dashboard.')
        setLoading(false)
        return
      }
      const json = (await res.json()) as OrgPayload
      setData(json)
      setSettingsNotes(json.organisation.settings.internalNotes ?? '')
      setError('')
    } catch {
      setError('Network error while loading organisation dashboard.')
    } finally {
      setLoading(false)
    }
  }, [orgId, router])

  useEffect(() => {
    loadData()
  }, [loadData])

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.replace(data?.isSuperAdminOverride ? '/superadmin/organisations' : '/login')
  }

  const scopedEventIds = useMemo(() => {
    if (!data) return new Set<string>()
    if (selectedEventId === 'all') return new Set(data.events.map((e) => e.id))
    return new Set([selectedEventId])
  }, [data, selectedEventId])

  const activeEvent = useMemo(
    () => (data && selectedEventId !== 'all' ? data.events.find((e) => e.id === selectedEventId) : data?.events[0]),
    [data, selectedEventId],
  )

  const scopedTiers = useMemo(() => (data?.ticketTypes ?? []).filter((t) => scopedEventIds.has(t.eventId)), [data, scopedEventIds])
  const scopedOrders = useMemo(() => (data?.orders ?? []).filter((o) => scopedEventIds.has(o.eventId)), [data, scopedEventIds])
  const scopedPayments = useMemo(() => (data?.payments ?? []).filter((p) => scopedEventIds.has(p.eventId)), [data, scopedEventIds])
  const scopedAttendees = useMemo(() => (data?.attendees ?? []).filter((a) => scopedEventIds.has(a.eventId)), [data, scopedEventIds])
  const scopedRefunds = useMemo(() => (data?.refunds ?? []).filter((r) => scopedEventIds.has(r.eventId)), [data, scopedEventIds])
  const scopedDisputes = useMemo(() => (data?.disputes ?? []).filter((d) => scopedEventIds.has(d.eventId)), [data, scopedEventIds])
  const scopedSettlements = useMemo(() => (data?.settlements ?? []).filter((s) => scopedEventIds.has(s.eventId)), [data, scopedEventIds])

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault()
    if (!evForm.name.trim() || !evForm.venue.trim() || !evForm.startDate) {
      toast.error('Event name, venue, and start date are required.')
      return
    }
    setCreatingEvent(true)
    try {
      const tiers = []
      if (evForm.tier1Name.trim() && Number(evForm.tier1Cap) > 0) {
        tiers.push({
          name: evForm.tier1Name.trim(),
          priceNgn: Number(evForm.tier1Price) || 0,
          capacity: Number(evForm.tier1Cap),
        })
      }
      if (evForm.tier2Name.trim() && Number(evForm.tier2Cap) > 0) {
        tiers.push({
          name: evForm.tier2Name.trim(),
          priceNgn: Number(evForm.tier2Price) || 0,
          capacity: Number(evForm.tier2Cap),
        })
      }
      const res = await fetch(`/api/org/${encodeURIComponent(orgId)}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...evForm,
          endDate: evForm.endDate || evForm.startDate,
          salesCloseAt: evForm.salesCloseAt || evForm.endDate || evForm.startDate,
          expectedAttendance: Number(evForm.expectedAttendance) || 0,
          capacity: Number(evForm.capacity) || 500,
          ticketTiers: tiers,
          performedByStaff: performedByStaff.trim() || undefined,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(json.error || 'Could not create event.')
        return
      }
      toast.success(`Event "${json.event.name}" created with ${json.ticketTypes?.length ?? 0} ticket tier(s).`)
      setCreateEventOpen(false)
      setSelectedEventId(json.event.id)
      await loadData()
    } catch {
      toast.error('Network error while creating event.')
    } finally {
      setCreatingEvent(false)
    }
  }

  async function handleAddTier(e: React.FormEvent) {
    e.preventDefault()
    if (!activeEvent) return toast.error('Create or select an event first.')
    const res = await fetch(`/api/workspace/${encodeURIComponent(activeEvent.id)}/ticketing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create_tier',
        name: newTier.name,
        priceNgn: Number(newTier.priceNgn),
        capacity: Number(newTier.capacity),
        performedByStaff: performedByStaff.trim() || undefined,
      }),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) return toast.error(json.error || 'Failed to add ticket category.')
    toast.success(`Ticket tier "${json.tier.name}" added.`)
    setNewTier({ name: '', priceNgn: '0', capacity: '100' })
    await loadData()
  }

  async function handleCheckIn(e: React.FormEvent) {
    e.preventDefault()
    if (!activeEvent) return toast.error('Select an event first.')
    const res = await fetch(`/api/workspace/${encodeURIComponent(activeEvent.id)}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'scan',
        qrOrCode: qrInput.trim(),
        gateName: gateInput.trim() || 'Main Gate',
      }),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) return toast.error(json.error || 'Ticket check-in rejected.')
    toast.success('Ticket verified & checked in.')
    setQrInput('')
    await loadData()
  }

  async function handleCreateDispute(e: React.FormEvent) {
    e.preventDefault()
    if (!activeEvent) return toast.error('Select an event first.')
    const res = await fetch(`/api/workspace/${encodeURIComponent(activeEvent.id)}/disputes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...newDispute,
        performedByStaff: performedByStaff.trim() || undefined,
      }),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) return toast.error(json.error || 'Could not log dispute.')
    toast.success(`Dispute ${json.dispute?.reference ?? ''} logged.`)
    setNewDispute({ customerName: '', customerEmail: '', subject: '', description: '' })
    await loadData()
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault()
    if (!data) return
    const res = await fetch(`/api/org/${encodeURIComponent(orgId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        settings: { ...data.organisation.settings, internalNotes: settingsNotes },
        performedByStaff: performedByStaff.trim() || undefined,
      }),
    })
    if (!res.ok) return toast.error('Could not save settings.')
    toast.success('Organisation settings saved.')
    await loadData()
  }

  async function handlePublishAction(
    eventId: string,
    targetStatus: 'PUBLISHED' | 'SALES_OPEN' | 'SALES_CLOSED' | 'UNPUBLISHED',
  ) {
    const res = await fetch(
      `/api/org/${encodeURIComponent(orgId)}/events/${encodeURIComponent(eventId)}/publish`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'transition',
          targetStatus,
          performedByStaff: performedByStaff.trim() || undefined,
        }),
      },
    )
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      toast.error(json.error || 'Could not update publication status.')
      return
    }
    toast.success(`Event publication status updated to ${targetStatus.replace('_', ' ')}.`)
    await loadData()
  }

  async function handleCopyEventLink(slug?: string) {
    if (!slug) return toast.error('Save or publish the event first to generate a public link.')
    const url = `${window.location.origin}/events/${slug}`
    await navigator.clipboard?.writeText(url)
    toast.success('Public event link copied to clipboard.')
  }

  async function handleShareEvent(ev: CommandEvent) {
    if (!ev.slug) return toast.error('Publish the event first to share it.')
    const url = `${window.location.origin}/events/${ev.slug}`
    if (navigator.share) {
      try {
        await navigator.share({ title: ev.name, text: ev.description.slice(0, 120), url })
        return
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard?.writeText(url)
    toast.success('Public event link copied to clipboard.')
  }

  async function handleResendTickets(eventId: string, orderRef: string) {
    const res = await fetch(
      `/api/org/${encodeURIComponent(orgId)}/events/${encodeURIComponent(eventId)}/publish`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'resend_tickets', orderRef }),
      },
    )
    const json = await res.json().catch(() => ({}))
    if (!res.ok) return toast.error(json.error || 'Could not resend tickets.')
    if (json.emailResult?.sent) {
      toast.success('Tickets emailed successfully.')
    } else {
      toast.warning(`Email not sent: ${json.emailResult?.reason || 'provider unconfigured'}`)
    }
    await loadData()
  }

  function exportCsv(filename: string, rows: string[][]) {
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Exported ${filename}`)
  }

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <Loader2 className="size-6 animate-spin text-brand-ink" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-background p-6 text-center">
        <p className="font-display text-xl font-extrabold text-error">{error || 'Dashboard unavailable.'}</p>
        <Link href="/login" className="rounded-lg bg-lime px-4 py-2 text-xs font-semibold text-on-lime">
          Return to Login
        </Link>
      </div>
    )
  }

  const eventNameById = new Map(data.events.map((e) => [e.id, e.name]))

  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-[250px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="flex h-[68px] items-center border-b border-sidebar-border px-5">
          <PassLogo subtitle="Operations" />
        </div>
        <div className="border-b border-sidebar-border px-4 py-3">
          <p className="truncate font-display text-xs font-extrabold text-foreground">{data.organisation.name}</p>
          <p className="font-mono text-[10.5px] text-subtle">{data.organisation.orgCode}</p>
        </div>
        <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 py-3">
          <ul className="flex flex-col gap-0.5">
            {ORG_TABS.map((t) => {
              const Icon = t.icon
              const active = activeTab === t.id
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={cn(
                      'flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-left text-[13px] font-medium transition-colors',
                      active
                        ? 'bg-lime/25 font-semibold text-foreground'
                        : 'text-muted-foreground hover:bg-sidebar-accent hover:text-foreground',
                    )}
                  >
                    <Icon className={cn('size-4 shrink-0', active ? 'text-brand-ink' : 'text-muted-foreground')} />
                    <span className="truncate">{t.label}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="border-t border-sidebar-border p-3">
          <ThemeSwitcher className="mb-2" />
          {data.isSuperAdminOverride && (
            <Link
              href="/superadmin/organisations"
              className="mb-1.5 flex h-8 items-center justify-center rounded-md border border-border bg-tonal text-xs font-semibold hover:bg-elevated"
            >
              Back to PASS Command
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex h-8 w-full items-center gap-2 rounded-md px-3 text-xs font-medium text-error hover:bg-error/10"
          >
            <LogOut className="size-3.5" /> Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-[68px] flex-wrap items-center justify-between gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur-md md:px-7">
          <div className="flex items-center gap-3">
            <h1 className="font-display text-sm font-extrabold text-foreground sm:text-base">
              {ORG_TABS.find((t) => t.id === activeTab)?.label}
            </h1>
            {data.isSuperAdminOverride && (
              <StatusPill tone="warning">Super Admin View</StatusPill>
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={performedByStaff}
              onChange={(e) => setPerformedByStaff(e.target.value)}
              placeholder="Staff name (audit tag)"
              className="hidden h-8 w-44 rounded-lg border border-border bg-tonal px-2.5 text-xs outline-none focus:border-brand sm:block"
            />
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              aria-label="Filter by event"
              className="h-8 rounded-lg border border-border bg-tonal px-2.5 text-xs font-medium outline-none focus:border-brand"
            >
              <option value="all">All Events ({data.events.length})</option>
              {data.events.map((ev) => (
                <option key={ev.id} value={ev.id}>{ev.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setCreateEventOpen(true)}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-lime px-3 text-xs font-semibold text-on-lime hover:bg-lime/85"
            >
              <Plus className="size-3.5" /> Create Event
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6 lg:p-8">
          {activeTab === 'overview' && (
            <div className="flex flex-col gap-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-ink">
                  {data.organisation.orgCode}
                </p>
                <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                  {data.organisation.name}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                  Dedicated PASS Operations workspace. Manage all events, ticketing, orders, payments, check-ins, disputes, and finance for this organisation.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'Events', value: data.totals.totalEvents },
                  { label: 'Tickets Sold', value: `${data.totals.ticketsSold.toLocaleString()} / ${data.totals.ticketsCapacity.toLocaleString()}` },
                  { label: 'Gross Revenue', value: formatNgn(data.totals.grossRevenueNgn) },
                  { label: 'Net Revenue', value: formatNgn(data.totals.netRevenueNgn) },
                  { label: 'Orders', value: data.totals.totalOrders },
                  { label: 'Attendees', value: data.totals.totalAttendees },
                  { label: 'Check-ins', value: data.totals.totalCheckIns },
                  { label: 'Open Disputes', value: data.totals.openDisputes },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-2xl border border-border bg-surface p-4">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-subtle">{kpi.label}</p>
                    <p className="mt-1 font-display text-xl font-extrabold tabular text-foreground">{kpi.value}</p>
                  </div>
                ))}
              </div>
              <SectionCard title="Organisation Events" subtitle="Each event maintains independent ticketing, orders, check-ins, disputes, and finance.">
                {data.events.length === 0 ? (
                  <div className="py-10 text-center text-xs text-muted-foreground">
                    No events created yet. Click <strong>Create Event</strong> to launch this organisation&apos;s first event.
                  </div>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {data.events.map((ev) => (
                      <div key={ev.id} className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-tonal/30 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-display text-sm font-extrabold text-foreground">{ev.name}</p>
                            <p className="font-mono text-[11px] text-subtle">{ev.eventCode} · {ev.venue}</p>
                          </div>
                          <StatusPill tone={ev.status === 'Live' ? 'success' : 'neutral'}>{ev.status}</StatusPill>
                        </div>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>Readiness: <strong className="text-foreground">{ev.readinessStatus ?? 'In Review'}</strong></span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedEventId(ev.id)
                              setActiveTab('ticketing')
                            }}
                            className="font-semibold text-brand-ink hover:underline"
                          >
                            Manage Event →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </SectionCard>
            </div>
          )}

          {activeTab === 'profile' && (
            <SectionCard title="Organisation Profile" subtitle="Client organisation contact record and internal PASS account status.">
              <dl className="grid gap-4 text-xs sm:grid-cols-2">
                <div><dt className="text-subtle">Organisation Name</dt><dd className="mt-0.5 text-sm font-semibold">{data.organisation.name}</dd></div>
                <div><dt className="text-subtle">Organisation ID</dt><dd className="mt-0.5 font-mono text-sm font-semibold">{data.organisation.orgCode}</dd></div>
                <div><dt className="text-subtle">Contact Person</dt><dd className="mt-0.5 text-sm font-semibold">{data.organisation.contactName}</dd></div>
                <div><dt className="text-subtle">Email (client record only)</dt><dd className="mt-0.5 text-sm">{data.organisation.email}</dd></div>
                <div><dt className="text-subtle">Phone Number</dt><dd className="mt-0.5 font-mono text-sm">{data.organisation.phone}</dd></div>
                <div><dt className="text-subtle">Internal Account Username</dt><dd className="mt-0.5 font-mono text-sm font-bold">{data.account?.username ?? '—'}</dd></div>
              </dl>
            </SectionCard>
          )}

          {activeTab === 'events' && (
            <SectionCard
              title="Events"
              subtitle="Create and manage multiple independent events under this organisation."
              action={
                <button
                  type="button"
                  onClick={() => setCreateEventOpen(true)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-lime px-3 text-xs font-semibold text-on-lime"
                >
                  <Plus className="size-3.5" /> Create Event
                </button>
              }
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[11px] uppercase text-subtle">
                      <th className="py-2 pr-4">Event & Public Slug</th>
                      <th className="py-2 pr-4">Venue</th>
                      <th className="py-2 pr-4">Capacity</th>
                      <th className="py-2 pr-4">Publication</th>
                      <th className="py-2 text-right">Publishing Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {data.events.map((ev) => {
                      const pub = ev.publicationStatus ?? 'DRAFT'
                      return (
                        <tr key={ev.id}>
                          <td className="py-3 pr-4">
                            <p className="font-semibold text-foreground">{ev.name}</p>
                            <p className="font-mono text-[11px] text-subtle">
                              {ev.eventCode} · {ev.slug ? `/events/${ev.slug}` : 'No slug yet'}
                            </p>
                          </td>
                          <td className="py-3 pr-4">{ev.venue}, {ev.city}</td>
                          <td className="py-3 pr-4 tabular">{ev.capacity.toLocaleString()}</td>
                          <td className="py-3 pr-4">
                            <StatusPill
                              tone={
                                pub === 'SALES_OPEN'
                                  ? 'lime'
                                  : pub === 'PUBLISHED'
                                    ? 'success'
                                    : pub === 'CANCELLED'
                                      ? 'error'
                                      : 'neutral'
                              }
                            >
                              {pub.replace('_', ' ')}
                            </StatusPill>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {ev.slug && (
                                <Link
                                  href={`/events/${ev.slug}?preview=1`}
                                  target="_blank"
                                  className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2 text-[11px] font-semibold hover:bg-tonal"
                                >
                                  <ExternalLink className="size-3" /> Preview
                                </Link>
                              )}
                              <button
                                type="button"
                                onClick={() => handleCopyEventLink(ev.slug)}
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2 text-[11px] font-semibold hover:bg-tonal"
                              >
                                <Copy className="size-3" /> Copy
                              </button>
                              <button
                                type="button"
                                onClick={() => handleShareEvent(ev)}
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2 text-[11px] font-semibold hover:bg-tonal"
                              >
                                <Share2 className="size-3" /> Share
                              </button>
                              {(pub === 'DRAFT' || pub === 'READY_TO_PUBLISH' || pub === 'UNPUBLISHED') && (
                                <button
                                  type="button"
                                  onClick={() => handlePublishAction(ev.id, 'PUBLISHED')}
                                  className="inline-flex h-7 items-center rounded-md bg-lime px-2.5 text-[11px] font-semibold text-on-lime"
                                >
                                  Publish
                                </button>
                              )}
                              {(pub === 'PUBLISHED' || pub === 'SALES_CLOSED') && (
                                <button
                                  type="button"
                                  onClick={() => handlePublishAction(ev.id, 'SALES_OPEN')}
                                  className="inline-flex h-7 items-center rounded-md bg-lime px-2.5 text-[11px] font-semibold text-on-lime"
                                >
                                  Open Sales
                                </button>
                              )}
                              {pub === 'SALES_OPEN' && (
                                <button
                                  type="button"
                                  onClick={() => handlePublishAction(ev.id, 'SALES_CLOSED')}
                                  className="inline-flex h-7 items-center rounded-md border border-warning/40 bg-warning/10 px-2 text-[11px] font-semibold text-warning"
                                >
                                  Close Sales
                                </button>
                              )}
                              {(pub === 'PUBLISHED' || pub === 'SALES_OPEN' || pub === 'SALES_CLOSED') && (
                                <button
                                  type="button"
                                  onClick={() => handlePublishAction(ev.id, 'UNPUBLISHED')}
                                  className="inline-flex h-7 items-center rounded-md border border-border px-2 text-[11px] font-semibold text-muted-foreground hover:bg-tonal"
                                >
                                  Unpublish
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          )}

          {activeTab === 'ticketing' && (
            <div className="flex flex-col gap-5">
              <SectionCard title="Ticket Categories" subtitle={activeEvent ? `Showing tiers for ${selectedEventId === 'all' ? 'all events' : activeEvent.name}` : 'Create an event first.'}>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[11px] uppercase text-subtle">
                        <th className="py-2 pr-4">Event</th>
                        <th className="py-2 pr-4">Tier</th>
                        <th className="py-2 pr-4">Price</th>
                        <th className="py-2 pr-4">Sold / Reserved / Available</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {scopedTiers.map((t) => {
                        const reserved = t.reserved ?? 0
                        const available = Math.max(0, t.capacity - t.sold - reserved)
                        return (
                          <tr key={t.id}>
                            <td className="py-2.5 pr-4">{eventNameById.get(t.eventId) ?? t.eventId}</td>
                            <td className="py-2.5 pr-4 font-semibold">{t.name}</td>
                            <td className="py-2.5 pr-4 tabular">{t.priceNgn === 0 ? 'Free' : formatNgn(t.priceNgn)}</td>
                            <td className="py-2.5 pr-4 tabular">
                              {t.sold} sold · {reserved} reserved · <strong className="text-foreground">{available} avail</strong>
                            </td>
                            <td className="py-2.5"><StatusPill tone={t.published === false ? 'neutral' : 'success'}>{t.published === false ? 'Hidden' : 'Published'}</StatusPill></td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
              {activeEvent && (
                <SectionCard title={`Add Ticket Tier — ${activeEvent.name}`}>
                  <form onSubmit={handleAddTier} className="grid gap-3 sm:grid-cols-4">
                    <input required placeholder="Tier name (e.g. Early Bird)" value={newTier.name} onChange={(e) => setNewTier({ ...newTier, name: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3 text-xs" />
                    <input type="number" min="0" placeholder="Price (NGN)" value={newTier.priceNgn} onChange={(e) => setNewTier({ ...newTier, priceNgn: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3 text-xs" />
                    <input type="number" min="1" placeholder="Quantity" value={newTier.capacity} onChange={(e) => setNewTier({ ...newTier, capacity: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3 text-xs" />
                    <button type="submit" className="h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">Add Category</button>
                  </form>
                </SectionCard>
              )}
            </div>
          )}

          {activeTab === 'orders' && (
            <SectionCard title="Orders" subtitle="Order records isolated to this organisation and selected event.">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead><tr className="border-b border-border text-[11px] uppercase text-subtle"><th className="py-2 pr-4">Ref</th><th className="py-2 pr-4">Event</th><th className="py-2 pr-4">Buyer</th><th className="py-2 pr-4">Qty</th><th className="py-2 pr-4">Total</th><th className="py-2 pr-4">Status</th><th className="py-2 text-right">Actions</th></tr></thead>
                  <tbody className="divide-y divide-border/60">
                    {scopedOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-2.5 pr-4 font-mono font-semibold">{o.reference}</td>
                        <td className="py-2.5 pr-4">{eventNameById.get(o.eventId)}</td>
                        <td className="py-2.5 pr-4">{o.customerName}</td>
                        <td className="py-2.5 pr-4 tabular">{o.quantity}</td>
                        <td className="py-2.5 pr-4 tabular font-semibold">{formatNgn(o.totalNgn)}</td>
                        <td className="py-2.5 pr-4"><StatusPill tone={o.status === 'Successful' ? 'success' : o.status === 'Pending' ? 'warning' : 'error'}>{o.status}</StatusPill></td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link href={`/orders/${encodeURIComponent(o.reference)}`} target="_blank" className="inline-flex h-7 items-center gap-1 rounded-md border border-border px-2 text-[11px] font-semibold hover:bg-tonal">
                              <ExternalLink className="size-3" /> View
                            </Link>
                            {o.status === 'Successful' && (
                              <button
                                type="button"
                                onClick={() => handleResendTickets(o.eventId, o.reference)}
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-border px-2 text-[11px] font-semibold hover:bg-tonal"
                              >
                                <Send className="size-3" /> Resend
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          )}

          {activeTab === 'payments' && (
            <SectionCard title="Payments" subtitle="Verified payment records for this organisation.">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-xs">
                  <thead><tr className="border-b border-border text-[11px] uppercase text-subtle"><th className="py-2 pr-4">Ref</th><th className="py-2 pr-4">Event</th><th className="py-2 pr-4">Method</th><th className="py-2 pr-4">Amount</th><th className="py-2 pr-4">Webhook</th><th className="py-2">Status</th></tr></thead>
                  <tbody className="divide-y divide-border/60">
                    {scopedPayments.map((p) => (
                      <tr key={p.id}><td className="py-2.5 pr-4 font-mono font-semibold">{p.transactionRef}</td><td className="py-2.5 pr-4">{eventNameById.get(p.eventId)}</td><td className="py-2.5 pr-4">{p.provider} · {p.method}</td><td className="py-2.5 pr-4 tabular font-semibold">{formatNgn(p.amountNgn)}</td><td className="py-2.5 pr-4">{p.webhookStatus}</td><td className="py-2.5"><StatusPill tone={p.status === 'Successful' ? 'success' : p.status === 'Pending' ? 'warning' : 'error'}>{p.status}</StatusPill></td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          )}

          {activeTab === 'attendees' && (
            <SectionCard title="Attendees" subtitle="Registered attendees across selected event scope.">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead><tr className="border-b border-border text-[11px] uppercase text-subtle"><th className="py-2 pr-4">Name</th><th className="py-2 pr-4">Event</th><th className="py-2 pr-4">Ticket Code</th><th className="py-2 pr-4">Tier</th><th className="py-2">Checked In</th></tr></thead>
                  <tbody className="divide-y divide-border/60">
                    {scopedAttendees.map((a) => (
                      <tr key={a.id}><td className="py-2.5 pr-4 font-semibold">{a.name}</td><td className="py-2.5 pr-4">{eventNameById.get(a.eventId)}</td><td className="py-2.5 pr-4 font-mono">{a.ticketCode}</td><td className="py-2.5 pr-4">{a.ticketType}</td><td className="py-2.5"><StatusPill tone={a.checkedIn ? 'success' : 'neutral'}>{a.checkedIn ? 'Yes' : 'No'}</StatusPill></td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          )}

          {activeTab === 'checkin' && (
            <SectionCard title="Check-in & Access Control" subtitle="Verify HMAC-signed QR payloads and prevent duplicate entry.">
              <form onSubmit={handleCheckIn} className="grid gap-3 sm:grid-cols-4">
                <input required placeholder="Paste QR payload or ticket code" value={qrInput} onChange={(e) => setQrInput(e.target.value)} className="h-9 rounded-lg border border-border bg-tonal px-3 text-xs sm:col-span-2" />
                <input placeholder="Gate name" value={gateInput} onChange={(e) => setGateInput(e.target.value)} className="h-9 rounded-lg border border-border bg-tonal px-3 text-xs" />
                <button type="submit" className="h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">Verify & Check In</button>
              </form>
            </SectionCard>
          )}

          {activeTab === 'disputes' && (
            <div className="flex flex-col gap-5">
              <SectionCard title="Disputes" subtitle="Track and resolve customer disputes for this organisation's events.">
                {scopedDisputes.length === 0 ? (
                  <p className="py-6 text-xs text-muted-foreground">No disputes recorded.</p>
                ) : (
                  <ul className="divide-y divide-border/60 text-xs">
                    {scopedDisputes.map((d) => (
                      <li key={d.id} className="flex items-center justify-between py-3">
                        <div>
                          <p className="font-semibold">{d.reference} — {d.subject}</p>
                          <p className="text-muted-foreground">{d.customerName} ({d.customerEmail})</p>
                        </div>
                        <StatusPill tone={d.status === 'Open' ? 'warning' : 'success'}>{d.status}</StatusPill>
                      </li>
                    ))}
                  </ul>
                )}
              </SectionCard>
              {activeEvent && (
                <SectionCard title={`Log Dispute — ${activeEvent.name}`}>
                  <form onSubmit={handleCreateDispute} className="grid gap-3 sm:grid-cols-2">
                    <input required placeholder="Customer Name" value={newDispute.customerName} onChange={(e) => setNewDispute({ ...newDispute, customerName: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3 text-xs" />
                    <input required type="email" placeholder="Customer Email" value={newDispute.customerEmail} onChange={(e) => setNewDispute({ ...newDispute, customerEmail: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3 text-xs" />
                    <input required placeholder="Subject" value={newDispute.subject} onChange={(e) => setNewDispute({ ...newDispute, subject: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3 text-xs sm:col-span-2" />
                    <textarea required placeholder="Description & evidence notes" value={newDispute.description} onChange={(e) => setNewDispute({ ...newDispute, description: e.target.value })} className="rounded-lg border border-border bg-tonal p-3 text-xs sm:col-span-2" rows={2} />
                    <button type="submit" className="h-9 w-fit rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">Log Dispute</button>
                  </form>
                </SectionCard>
              )}
            </div>
          )}

          {activeTab === 'refunds' && (
            <SectionCard title="Refunds">
              {scopedRefunds.length === 0 ? <p className="py-6 text-xs text-muted-foreground">No refunds recorded.</p> : (
                <table className="w-full text-left text-xs">
                  <thead><tr className="border-b border-border text-[11px] uppercase text-subtle"><th className="py-2 pr-4">Ref</th><th className="py-2 pr-4">Customer</th><th className="py-2 pr-4">Amount</th><th className="py-2 pr-4">Reason</th><th className="py-2">Status</th></tr></thead>
                  <tbody className="divide-y divide-border/60">
                    {scopedRefunds.map((r) => (
                      <tr key={r.id}><td className="py-2.5 pr-4 font-mono">{r.reference}</td><td className="py-2.5 pr-4">{r.customerName}</td><td className="py-2.5 pr-4 tabular font-semibold">{formatNgn(r.amountNgn)}</td><td className="py-2.5 pr-4">{r.reason}</td><td className="py-2.5"><StatusPill tone="warning">{r.status}</StatusPill></td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </SectionCard>
          )}

          {activeTab === 'finance' && (
            <SectionCard title="Finance & Settlements" subtitle="Event-level financial breakdown derived strictly from verified database records.">
              <div className="mb-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-border bg-tonal/40 p-3.5"><p className="text-[11px] text-subtle">Gross Revenue</p><p className="mt-0.5 font-display text-lg font-extrabold tabular">{formatNgn(data.totals.grossRevenueNgn)}</p></div>
                <div className="rounded-xl border border-border bg-tonal/40 p-3.5"><p className="text-[11px] text-subtle">Total Refunds</p><p className="mt-0.5 font-display text-lg font-extrabold tabular text-error">{formatNgn(data.totals.totalRefundsNgn)}</p></div>
                <div className="rounded-xl border border-border bg-tonal/40 p-3.5"><p className="text-[11px] text-subtle">Net Revenue</p><p className="mt-0.5 font-display text-lg font-extrabold tabular text-success">{formatNgn(data.totals.netRevenueNgn)}</p></div>
              </div>
              {scopedSettlements.length > 0 && (
                <table className="w-full text-left text-xs">
                  <thead><tr className="border-b border-border text-[11px] uppercase text-subtle"><th className="py-2 pr-4">Ref</th><th className="py-2 pr-4">Event</th><th className="py-2 pr-4">Net Payable</th><th className="py-2">Status</th></tr></thead>
                  <tbody className="divide-y divide-border/60">
                    {scopedSettlements.map((s) => (
                      <tr key={s.id}><td className="py-2.5 pr-4 font-mono">{s.reference}</td><td className="py-2.5 pr-4">{eventNameById.get(s.eventId)}</td><td className="py-2.5 pr-4 tabular font-semibold">{formatNgn(s.netPayableNgn)}</td><td className="py-2.5"><StatusPill tone={s.status === 'Paid' ? 'success' : 'warning'}>{s.status}</StatusPill></td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </SectionCard>
          )}

          {activeTab === 'reports' && (
            <SectionCard title="Reports & Analytics" subtitle="Export live organisation records to CSV.">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportCsv(`${data.organisation.orgCode}-orders.csv`, [
                      ['Reference', 'Event', 'Customer', 'Email', 'Qty', 'Total NGN', 'Status'],
                      ...scopedOrders.map((o) => [o.reference, eventNameById.get(o.eventId) ?? '', o.customerName, o.customerEmail, String(o.quantity), String(o.totalNgn), o.status]),
                    ])
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime"
                >
                  <Download className="size-3.5" /> Export Orders CSV
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportCsv(`${data.organisation.orgCode}-attendees.csv`, [
                      ['Name', 'Email', 'Phone', 'Event', 'Ticket Code', 'Type', 'Checked In'],
                      ...scopedAttendees.map((a) => [a.name, a.email, a.phone, eventNameById.get(a.eventId) ?? '', a.ticketCode, a.ticketType, a.checkedIn ? 'Yes' : 'No']),
                    ])
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-4 text-xs font-semibold hover:bg-tonal"
                >
                  <Download className="size-3.5" /> Export Attendees CSV
                </button>
              </div>
            </SectionCard>
          )}

          {activeTab === 'notifications' && (
            <SectionCard title="Notifications">
              {data.notifications.length === 0 ? <p className="py-6 text-xs text-muted-foreground">No alerts right now.</p> : (
                <ul className="divide-y divide-border/60 text-xs">
                  {data.notifications.map((n) => (
                    <li key={n.id} className="py-3"><p className="font-semibold">{n.title}</p><p className="text-muted-foreground">{n.body}</p></li>
                  ))}
                </ul>
              )}
            </SectionCard>
          )}

          {activeTab === 'activity' && (
            <SectionCard title="Activity Logs" subtitle="Immutable audit trail for this organisation and its events.">
              <ul className="divide-y divide-border/60 text-xs">
                {data.activityLogs.slice(0, 40).map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="font-medium text-foreground">{l.action}</p>
                      <p className="text-[11px] text-subtle">{l.actor}{l.performedByStaff ? ` (Staff: ${l.performedByStaff})` : ''} · {l.reference}</p>
                    </div>
                    <span className="text-[11px] text-muted-foreground tabular">{new Date(l.timestamp).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          {activeTab === 'settings' && (
            <SectionCard title="Organisation Settings">
              <form onSubmit={handleSaveSettings} className="flex max-w-lg flex-col gap-3">
                <label className="text-xs font-semibold">Internal Operational Notes</label>
                <textarea
                  rows={4}
                  value={settingsNotes}
                  onChange={(e) => setSettingsNotes(e.target.value)}
                  className="rounded-lg border border-border bg-tonal p-3 text-xs outline-none focus:border-brand"
                />
                <button type="submit" className="h-9 w-fit rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">
                  Save Settings
                </button>
              </form>
            </SectionCard>
          )}
        </main>
      </div>

      {/* Create Event Modal (Sections A–F inside Organisation Dashboard) */}
      {createEventOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/45 p-4 backdrop-blur-xs">
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <button
              type="button"
              onClick={() => setCreateEventOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-tonal"
              aria-label="Close modal"
            >
              <X className="size-4" />
            </button>
            <h2 className="font-display text-xl font-extrabold text-foreground">Create Event</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Automatically linked to <strong>{data.organisation.name}</strong> ({data.organisation.orgCode}). Designated event contacts do not get a separate login account.
            </p>

            <form onSubmit={handleCreateEvent} className="mt-4 flex flex-col gap-5 text-xs">
              <section className="grid gap-3 sm:grid-cols-2">
                <p className="font-display text-xs font-bold uppercase tracking-wider text-brand-ink sm:col-span-2">A. Basic Event Information</p>
                <input required placeholder="Event Name" value={evForm.name} onChange={(e) => setEvForm({ ...evForm, name: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3 sm:col-span-2" />
                <select value={evForm.category} onChange={(e) => setEvForm({ ...evForm, category: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3">
                  {['Business', 'Music', 'Technology', 'Faith', 'Sports', 'Arts & Culture'].map((c) => <option key={c}>{c}</option>)}
                </select>
                <select value={evForm.eventType} onChange={(e) => setEvForm({ ...evForm, eventType: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3">
                  <option>Physical</option><option>Virtual</option><option>Hybrid</option>
                </select>
                <textarea placeholder="Event Description" value={evForm.description} onChange={(e) => setEvForm({ ...evForm, description: e.target.value })} className="rounded-lg border border-border bg-tonal p-3 sm:col-span-2" rows={2} />
                <input placeholder="Event Website / Public Link (optional)" value={evForm.websiteUrl} onChange={(e) => setEvForm({ ...evForm, websiteUrl: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3 sm:col-span-2" />
              </section>

              <section className="grid gap-3 sm:grid-cols-3">
                <p className="font-display text-xs font-bold uppercase tracking-wider text-brand-ink sm:col-span-3">B. Date & Time</p>
                <div><label className="mb-1 block text-[11px] text-subtle">Start Date</label><input required type="date" value={evForm.startDate} onChange={(e) => setEvForm({ ...evForm, startDate: e.target.value })} className="h-9 w-full rounded-lg border border-border bg-tonal px-3" /></div>
                <div><label className="mb-1 block text-[11px] text-subtle">Start Time</label><input type="time" value={evForm.startTime} onChange={(e) => setEvForm({ ...evForm, startTime: e.target.value })} className="h-9 w-full rounded-lg border border-border bg-tonal px-3" /></div>
                <div><label className="mb-1 block text-[11px] text-subtle">End Date</label><input type="date" value={evForm.endDate} onChange={(e) => setEvForm({ ...evForm, endDate: e.target.value })} className="h-9 w-full rounded-lg border border-border bg-tonal px-3" /></div>
                <div><label className="mb-1 block text-[11px] text-subtle">End Time</label><input type="time" value={evForm.endTime} onChange={(e) => setEvForm({ ...evForm, endTime: e.target.value })} className="h-9 w-full rounded-lg border border-border bg-tonal px-3" /></div>
                <div><label className="mb-1 block text-[11px] text-subtle">Sales Open</label><input type="date" value={evForm.salesOpenAt} onChange={(e) => setEvForm({ ...evForm, salesOpenAt: e.target.value })} className="h-9 w-full rounded-lg border border-border bg-tonal px-3" /></div>
                <div><label className="mb-1 block text-[11px] text-subtle">Sales Close</label><input type="date" value={evForm.salesCloseAt} onChange={(e) => setEvForm({ ...evForm, salesCloseAt: e.target.value })} className="h-9 w-full rounded-lg border border-border bg-tonal px-3" /></div>
              </section>

              <section className="grid gap-3 sm:grid-cols-2">
                <p className="font-display text-xs font-bold uppercase tracking-wider text-brand-ink sm:col-span-2">C. Venue Information</p>
                <input required placeholder="Venue Name" value={evForm.venue} onChange={(e) => setEvForm({ ...evForm, venue: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3" />
                <input placeholder="Full Address" value={evForm.address} onChange={(e) => setEvForm({ ...evForm, address: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3" />
                <input placeholder="City" value={evForm.city} onChange={(e) => setEvForm({ ...evForm, city: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3" />
                <input placeholder="State" value={evForm.state} onChange={(e) => setEvForm({ ...evForm, state: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3" />
              </section>

              <section className="grid gap-3 sm:grid-cols-3">
                <p className="font-display text-xs font-bold uppercase tracking-wider text-brand-ink sm:col-span-3">D. Planning & Feasibility</p>
                <input type="number" placeholder="Expected Attendance" value={evForm.expectedAttendance} onChange={(e) => setEvForm({ ...evForm, expectedAttendance: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3" />
                <input type="number" placeholder="Estimated Capacity" value={evForm.capacity} onChange={(e) => setEvForm({ ...evForm, capacity: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3" />
                <select value={evForm.readinessStatus} onChange={(e) => setEvForm({ ...evForm, readinessStatus: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3">
                  <option>Draft</option><option>In Review</option><option>Feasible</option><option>Conditional</option><option>Ready</option><option>On Hold</option>
                </select>
                <input placeholder="Feasibility Assessment & Readiness Notes" value={evForm.feasibilityAssessment} onChange={(e) => setEvForm({ ...evForm, feasibilityAssessment: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3 sm:col-span-3" />
              </section>

              <section className="grid gap-3 sm:grid-cols-2">
                <p className="font-display text-xs font-bold uppercase tracking-wider text-brand-ink sm:col-span-2">E. Designated Event Contact (No separate login)</p>
                <input placeholder="Contact Person Name" value={evForm.contactName} onChange={(e) => setEvForm({ ...evForm, contactName: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3" />
                <input type="email" placeholder="Contact Email" value={evForm.contactEmail} onChange={(e) => setEvForm({ ...evForm, contactEmail: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3" />
                <input placeholder="Contact Phone" value={evForm.contactPhone} onChange={(e) => setEvForm({ ...evForm, contactPhone: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3" />
                <input placeholder="Operational Responsibility" value={evForm.contactResponsibility} onChange={(e) => setEvForm({ ...evForm, contactResponsibility: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3" />
              </section>

              <section className="grid gap-3 sm:grid-cols-3">
                <p className="font-display text-xs font-bold uppercase tracking-wider text-brand-ink sm:col-span-3">F. Initial Ticketing Configuration</p>
                <input placeholder="Tier 1 Name" value={evForm.tier1Name} onChange={(e) => setEvForm({ ...evForm, tier1Name: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3" />
                <input type="number" min="0" placeholder="Price (NGN)" value={evForm.tier1Price} onChange={(e) => setEvForm({ ...evForm, tier1Price: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3" />
                <input type="number" min="0" placeholder="Quantity" value={evForm.tier1Cap} onChange={(e) => setEvForm({ ...evForm, tier1Cap: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3" />
                <input placeholder="Tier 2 Name" value={evForm.tier2Name} onChange={(e) => setEvForm({ ...evForm, tier2Name: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3" />
                <input type="number" min="0" placeholder="Price (NGN)" value={evForm.tier2Price} onChange={(e) => setEvForm({ ...evForm, tier2Price: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3" />
                <input type="number" min="0" placeholder="Quantity" value={evForm.tier2Cap} onChange={(e) => setEvForm({ ...evForm, tier2Cap: e.target.value })} className="h-9 rounded-lg border border-border bg-tonal px-3" />
              </section>

              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <button type="button" onClick={() => setCreateEventOpen(false)} className="h-9 rounded-lg border border-border px-4 font-semibold hover:bg-tonal">
                  Cancel
                </button>
                <button type="submit" disabled={creatingEvent} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-4 font-semibold text-on-lime disabled:opacity-50">
                  {creatingEvent && <Loader2 className="size-3.5 animate-spin" />}
                  Create Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
