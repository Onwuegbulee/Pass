'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  KeyRound,
  Plus,
  ReceiptText,
  RefreshCw,
  Ticket,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { toast } from 'sonner'
import { Panel, PanelHeader, StatusPill } from '@/components/dashboard/panel'
import { FilterSelect, KpiGrid, OpsPageHeader } from '@/components/ops/ops-primitives'
import { downloadCsv } from '@/lib/export'
import { formatNaira, formatNumber } from '@/lib/format'
import { salesSeries } from '@/lib/data'
import { useCommand } from './command-provider'

export function CommandOverview() {
  const { data, refresh } = useCommand()
  const [range, setRange] = useState<'7' | '30' | '90'>('30')
  const [refreshing, setRefreshing] = useState(false)

  if (!data) return null
  const { kpis, events, eventAccounts, settlements, enquiries, auditLogs, ticketTypes } = data

  const kpiCards = [
    { id: 'total-events', label: 'Total Events', value: formatNumber(kpis.totalEvents), icon: CalendarDays },
    { id: 'active-events', label: 'Active Events', value: formatNumber(kpis.activeEvents), accent: 'success' as const, icon: CheckCircle2 },
    { id: 'upcoming-events', label: 'Upcoming Events', value: formatNumber(kpis.upcomingEvents), icon: Clock },
    { id: 'live-events', label: 'Live Events', value: formatNumber(kpis.liveEvents), accent: 'lime' as const, icon: ArrowUpRight },
    { id: 'completed-events', label: 'Completed Events', value: formatNumber(kpis.completedEvents), icon: CheckCircle2 },
    { id: 'tickets-sold', label: 'Total Tickets Sold', value: formatNumber(kpis.totalTicketsSold), accent: 'lime' as const, icon: Ticket },
    { id: 'gross-rev', label: 'Gross Ticket Revenue', value: formatNaira(kpis.grossTicketRevenue), icon: Wallet },
    { id: 'txns', label: 'Total Transactions', value: formatNumber(kpis.totalTransactions), icon: ReceiptText },
    { id: 'attendees', label: 'Total Attendees', value: formatNumber(kpis.totalAttendees), icon: Users },
    { id: 'checkins', label: 'Total Check-ins', value: formatNumber(kpis.totalCheckIns), accent: 'success' as const, icon: UserCheck },
    { id: 'active-accounts', label: 'Active Event Accounts', value: formatNumber(kpis.activeEventAccounts), icon: KeyRound },
    { id: 'pending-stl', label: 'Pending Settlements', value: formatNumber(kpis.pendingSettlements), accent: 'warning' as const, icon: AlertTriangle },
  ]

  const trendSeries = salesSeries.slice(-Number(range))

  const eventPerf = events.map((ev) => {
    const tiers = ticketTypes.filter((t) => t.eventId === ev.id)
    const sold = tiers.reduce((s, t) => s + t.sold, 0)
    const rev = tiers.reduce((s, t) => s + t.sold * t.priceNgn, 0)
    return { name: ev.name.split(' ').slice(0, 2).join(' '), sold, rev }
  })

  const statusDistribution = Array.from(
    events.reduce((map, ev) => {
      map.set(ev.status, (map.get(ev.status) ?? 0) + 1)
      return map
    }, new Map<string, number>()),
  ).map(([status, count]) => ({ status, count }))

  const attentionItems = [
    ...eventAccounts
      .filter((a) => a.status === 'Suspended')
      .map((a) => ({ id: a.id, label: `Suspended event account: ${a.accountCode}`, href: '/superadmin/event-accounts', tone: 'error' as const })),
    ...settlements
      .filter((s) => s.status === 'On Hold' || s.status === 'Review')
      .map((s) => ({ id: s.id, label: `Settlement ${s.reference} (${s.status})`, href: '/superadmin/finance', tone: s.status === 'On Hold' ? 'error' as const : 'warning' as const })),
    ...enquiries
      .filter((e) => e.status === 'New')
      .map((e) => ({ id: e.id, label: `New client enquiry: ${e.proposedEvent}`, href: '/superadmin/enquiries', tone: 'info' as const })),
  ]

  async function doRefresh() {
    setRefreshing(true)
    await refresh()
    setRefreshing(false)
    toast.success('PASS Command refreshed from database')
  }

  function exportSummary() {
    downloadCsv(
      'pass-command-events-summary.csv',
      ['Event ID', 'Name', 'Status', 'Venue', 'City', 'Capacity'],
      events.map((e) => [e.eventCode, e.name, e.status, e.venue, e.city, e.capacity]),
    )
    toast.success('Exported platform event summary CSV')
  }

  return (
    <div className="flex flex-col gap-6">
      <OpsPageHeader
        eyebrow="PASS Command · Executive Infrastructure View"
        title={`Welcome back, ${data.superAdmin?.fullName.split(' ')[0] ?? 'Admin'}`}
        description="Real-time overview of events, event-owned Operations accounts, ticketing velocity, and settlement operations."
        actions={
          <>
            <FilterSelect
              label="Date range"
              value={range}
              onChange={(v) => setRange(v as '7' | '30' | '90')}
              options={[
                { value: '7', label: 'Last 7 days' },
                { value: '30', label: 'Last 30 days' },
                { value: '90', label: 'Last 90 days' },
              ]}
            />
            <button
              type="button"
              onClick={exportSummary}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
            >
              <Download className="size-3.5" /> Export
            </button>
            <button
              type="button"
              onClick={doRefresh}
              disabled={refreshing}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
            >
              <RefreshCw className={refreshing ? 'size-3.5 animate-spin' : 'size-3.5'} /> Refresh
            </button>
            <Link
              href="/superadmin/events?new=1"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime hover:bg-lime/85"
            >
              <Plus className="size-4" /> Create Event
            </Link>
          </>
        }
      />

      {/* All 12 required KPIs arranged cleanly in a 4-column balanced grid */}
      <KpiGrid items={kpiCards} columns={4} />

      {/* Charts Row */}
      <div className="grid gap-5 xl:grid-cols-12">
        <Panel className="p-5 xl:col-span-8">
          <PanelHeader
            title="Ticket Sales & Revenue Trends"
            description="Platform-wide ticket velocity and gross checkout revenue (NGN)"
            className="px-0 pt-0"
          />
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendSeries}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
                <XAxis dataKey="label" tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatNaira(v, { compact: true })} width={56} />
                <Tooltip formatter={(val) => formatNaira(Number(val ?? 0))} />
                <Area type="monotone" dataKey="revenue" name="Gross Revenue" stroke="var(--brand)" fill="var(--chart-1)" fillOpacity={0.22} strokeWidth={2} />
                <Area type="monotone" dataKey="previousRevenue" name="Previous Period" stroke="var(--chart-3)" fill="none" strokeDasharray="4 4" strokeWidth={1.25} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="p-5 xl:col-span-4">
          <PanelHeader title="Event Status Distribution" description="Current lifecycle breakdown" className="px-0 pt-0" />
          <ul className="mt-5 flex flex-col gap-3">
            {statusDistribution.map((s) => (
              <li key={s.status} className="flex flex-col gap-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="font-medium text-foreground">{s.status}</span>
                  <span className="font-display font-bold tabular">{s.count}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-tonal">
                  <div
                    className="h-full rounded-full bg-lime"
                    style={{ width: `${Math.round((s.count / Math.max(1, events.length)) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-6 border-t border-border pt-4">
            <p className="font-display text-sm font-bold">Quick Actions</p>
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
              <Link href="/superadmin/events?new=1" className="rounded-lg border border-border bg-tonal px-3 py-2 font-semibold hover:bg-elevated">
                + New Event
              </Link>
              <Link href="/superadmin/event-accounts" className="rounded-lg border border-border bg-tonal px-3 py-2 font-semibold hover:bg-elevated">
                Event Accounts
              </Link>
              <Link href="/superadmin/operations" className="rounded-lg border border-border bg-tonal px-3 py-2 font-semibold hover:bg-elevated">
                Workspaces
              </Link>
              <Link href="/superadmin/enquiries" className="rounded-lg border border-border bg-tonal px-3 py-2 font-semibold hover:bg-elevated">
                Enquiries
              </Link>
            </div>
          </div>
        </Panel>
      </div>

      {/* Event Performance & Attention */}
      <div className="grid gap-5 xl:grid-cols-12">
        <Panel className="p-5 xl:col-span-7">
          <PanelHeader title="Event Performance (Tickets Sold)" description="Live database counts per provisioned event" className="px-0 pt-0" />
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eventPerf}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
                <XAxis dataKey="name" tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="sold" name="Tickets Sold" fill="var(--lime)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="p-5 xl:col-span-5">
          <PanelHeader title="Events & Accounts Requiring Attention" description={`${attentionItems.length} open operational items`} className="px-0 pt-0" />
          <ul className="mt-4 flex flex-col gap-2.5">
            {attentionItems.length === 0 ? (
              <li className="text-xs text-muted-foreground">All platform queues are clear.</li>
            ) : (
              attentionItems.map((item) => (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-tonal/50 px-3.5 py-2.5 text-xs transition-colors hover:bg-tonal"
                  >
                    <span className="truncate font-medium text-foreground">{item.label}</span>
                    <StatusPill tone={item.tone}>Review</StatusPill>
                  </Link>
                </li>
              ))
            )}
          </ul>
        </Panel>
      </div>

      {/* Upcoming Events & Recent Activity */}
      <div className="grid gap-5 xl:grid-cols-12">
        <Panel className="p-5 xl:col-span-7">
          <PanelHeader
            title="Upcoming & Active Events"
            description="Quick access to Event IDs and administrative Operations workspaces"
            className="px-0 pt-0"
            actions={
              <Link href="/superadmin/events" className="text-xs font-semibold text-brand-ink hover:underline">
                View all →
              </Link>
            }
          />
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[11px] uppercase tracking-wider text-subtle">
                  <th className="py-2 pr-3">Event</th>
                  <th className="py-2 px-3">Event ID</th>
                  <th className="py-2 px-3">Venue</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 pl-3 text-right">Workspace</th>
                </tr>
              </thead>
              <tbody>
                {events.slice(0, 5).map((ev) => (
                  <tr key={ev.id} className="border-b border-border last:border-0">
                    <td className="py-2.5 pr-3 font-medium text-foreground">{ev.name}</td>
                    <td className="py-2.5 px-3 font-mono text-subtle">{ev.eventCode}</td>
                    <td className="py-2.5 px-3 text-muted-foreground">{ev.venue}</td>
                    <td className="py-2.5 px-3">
                      <StatusPill tone={ev.status === 'Live' || ev.status === 'On Sale' ? 'lime' : 'neutral'}>
                        {ev.status}
                      </StatusPill>
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <Link href={`/workspace/${ev.id}`} className="inline-flex items-center gap-1 font-semibold text-brand-ink hover:underline">
                        Open <ExternalLink className="size-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel className="p-5 xl:col-span-5">
          <PanelHeader
            title="Recent Platform Activity"
            description="Immutable audit events"
            className="px-0 pt-0"
            actions={
              <Link href="/superadmin/audit" className="text-xs font-semibold text-brand-ink hover:underline">
                Full log →
              </Link>
            }
          />
          <ul className="mt-4 flex flex-col gap-2.5">
            {auditLogs.slice(0, 5).map((log) => (
              <li key={log.id} className="rounded-xl border border-border bg-tonal/40 px-3.5 py-2.5 text-xs">
                <p className="font-medium text-foreground">{log.action}</p>
                <p className="mt-0.5 text-[11px] text-subtle">
                  {log.actor} · {log.resource} · {new Date(log.timestamp).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  )
}
