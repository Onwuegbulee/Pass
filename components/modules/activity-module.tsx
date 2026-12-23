'use client'

import { useMemo, useState } from 'react'
import {
  Activity,
  BadgeCheck,
  CalendarDays,
  Download,
  FileClock,
  Lock,
  ShieldAlert,
  UserCheck,
  Wallet,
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
  SearchField,
  SectionTabs,
} from '@/components/ops/ops-primitives'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { downloadCsv } from '@/lib/export'
import { formatNumber } from '@/lib/format'
import type { AuditLogRecord } from '@/lib/ops-types'

const PAGE_SIZE = 8

function outcomeTone(o: AuditLogRecord['outcome']): StatusTone {
  if (o === 'Success') return 'success'
  if (o === 'Blocked') return 'warning'
  return 'error'
}

export function ActivityModule() {
  const { auditLogs, events } = usePassOps()

  const [tab, setTab] = useState<'all' | 'security'>('all')
  const [query, setQuery] = useState('')
  const [userFilter, setUserFilter] = useState('All')
  const [roleFilter, setRoleFilter] = useState('All')
  const [moduleFilter, setModuleFilter] = useState('All')
  const [actionTypeFilter, setActionTypeFilter] = useState('All')
  const [outcomeFilter, setOutcomeFilter] = useState('All')
  const [eventFilter, setEventFilter] = useState('All')
  const [dateFilter, setDateFilter] = useState('')
  const [page, setPage] = useState(0)

  const [selected, setSelected] = useState<AuditLogRecord | null>(null)

  const kpis = useMemo(() => {
    const staffActions = auditLogs.filter((l) => l.role !== 'Organiser').length
    const orgActions = auditLogs.filter((l) => l.module === 'Organisers').length
    const eventChanges = auditLogs.filter((l) => l.module === 'Events' || l.module === 'Event Requests').length
    const financial = auditLogs.filter((l) => l.actionType === 'Financial').length
    const security = auditLogs.filter((l) => l.isSecurityEvent || l.actionType === 'Security').length

    return [
      { id: 'total', label: 'Total activities', value: formatNumber(auditLogs.length), icon: FileClock },
      { id: 'staff', label: 'Staff actions', value: formatNumber(staffActions), icon: UserCheck },
      { id: 'org', label: 'Organiser governance', value: formatNumber(orgActions), accent: 'lime' as const, icon: BadgeCheck },
      { id: 'evt', label: 'Event changes', value: formatNumber(eventChanges), icon: CalendarDays },
      { id: 'fin', label: 'Financial actions', value: formatNumber(financial), accent: 'warning' as const, icon: Wallet },
      { id: 'sec', label: 'Security events', value: formatNumber(security), accent: 'error' as const, icon: ShieldAlert },
    ]
  }, [auditLogs])

  const actors = useMemo(() => Array.from(new Set(auditLogs.map((l) => l.actor))), [auditLogs])
  const roles = useMemo(() => Array.from(new Set(auditLogs.map((l) => l.role))), [auditLogs])
  const modules = useMemo(() => Array.from(new Set(auditLogs.map((l) => l.module))), [auditLogs])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return auditLogs.filter((l) => {
      if (tab === 'security' && !l.isSecurityEvent && l.actionType !== 'Security') return false
      if (userFilter !== 'All' && l.actor !== userFilter) return false
      if (roleFilter !== 'All' && l.role !== roleFilter) return false
      if (moduleFilter !== 'All' && l.module !== moduleFilter) return false
      if (actionTypeFilter !== 'All' && l.actionType !== actionTypeFilter) return false
      if (outcomeFilter !== 'All' && l.outcome !== outcomeFilter) return false
      if (eventFilter !== 'All' && l.relatedEvent !== eventFilter) return false
      if (dateFilter && !l.timestamp.toLowerCase().includes(dateFilter.toLowerCase())) return false
      if (!q) return true
      return (
        l.reference.toLowerCase().includes(q) ||
        l.actor.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.relatedRecord.toLowerCase().includes(q) ||
        l.context.toLowerCase().includes(q)
      )
    })
  }, [auditLogs, tab, query, userFilter, roleFilter, moduleFilter, actionTypeFilter, outcomeFilter, eventFilter, dateFilter])

  const paged = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)

  function exportAuditCsv() {
    downloadCsv(
      `pass-audit-logs-${tab}.csv`,
      ['Reference', 'Timestamp', 'Actor', 'Role', 'Action', 'Type', 'Module', 'Related Record', 'Related Event', 'IP / Device', 'Outcome'],
      filtered.map((l) => [
        l.reference,
        l.timestamp,
        l.actor,
        l.role,
        l.action,
        l.actionType,
        l.module,
        l.relatedRecord,
        l.relatedEvent ?? '—',
        l.ipOrDevice,
        l.outcome,
      ]),
    )
    toast.success(`Exported ${filtered.length} immutable audit records`)
  }

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-6 md:px-6 md:py-8 xl:px-8">
      <OpsPageHeader
        eyebrow="Administration · Immutable Governance"
        title="Activity & Audit Logs"
        description="Read-only operational and security audit trail across approvals, financial reviews, devices, and permissions."
        actions={
          <button
            type="button"
            onClick={exportAuditCsv}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-[13px] font-semibold hover:bg-tonal"
          >
            <Download className="size-4" />
            Export audit log
          </button>
        }
      />

      <KpiGrid items={kpis} columns={6} />

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-2">
          <SectionTabs
            value={tab}
            onChange={(t) => {
              setTab(t)
              setPage(0)
            }}
            tabs={[
              { id: 'all', label: 'All Audit Records', badge: auditLogs.length },
              {
                id: 'security',
                label: 'Security Events',
                badge: auditLogs.filter((l) => l.isSecurityEvent || l.actionType === 'Security').length,
              },
            ]}
          />
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-subtle">
            <Lock className="size-3.5" /> Read-only · Edit & delete disabled
          </span>
        </div>

        <PanelHeader
          icon={tab === 'security' ? ShieldAlert : Activity}
          title={tab === 'security' ? 'Security & Authentication Events' : 'Platform Audit Ledger'}
          description="Click any entry to inspect previous/new values and context"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SearchField
                value={query}
                onChange={(v) => {
                  setQuery(v)
                  setPage(0)
                }}
                placeholder="Ref, actor, action, record…"
                className="w-52"
              />
              <FilterSelect
                label="User"
                value={userFilter}
                onChange={(v) => {
                  setUserFilter(v)
                  setPage(0)
                }}
                options={[{ value: 'All', label: 'All users' }, ...actors.map((a) => ({ value: a, label: a }))]}
              />
              <FilterSelect
                label="Role"
                value={roleFilter}
                onChange={(v) => {
                  setRoleFilter(v)
                  setPage(0)
                }}
                options={[{ value: 'All', label: 'All roles' }, ...roles.map((r) => ({ value: r, label: r }))]}
              />
              <FilterSelect
                label="Module"
                value={moduleFilter}
                onChange={(v) => {
                  setModuleFilter(v)
                  setPage(0)
                }}
                options={[{ value: 'All', label: 'All modules' }, ...modules.map((m) => ({ value: m, label: m }))]}
              />
              <FilterSelect
                label="Action type"
                value={actionTypeFilter}
                onChange={(v) => {
                  setActionTypeFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All action types' },
                  { value: 'Approval', label: 'Approval' },
                  { value: 'Create', label: 'Create' },
                  { value: 'Update', label: 'Update' },
                  { value: 'Financial', label: 'Financial' },
                  { value: 'Security', label: 'Security' },
                  { value: 'Device', label: 'Device' },
                ]}
              />
              <FilterSelect
                label="Outcome"
                value={outcomeFilter}
                onChange={(v) => {
                  setOutcomeFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All outcomes' },
                  { value: 'Success', label: 'Success' },
                  { value: 'Blocked', label: 'Blocked' },
                  { value: 'Failed', label: 'Failed' },
                ]}
              />
              <FilterSelect
                label="Related event"
                value={eventFilter}
                onChange={(v) => {
                  setEventFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All events' },
                  ...events.map((e) => ({ value: e.title, label: e.title })),
                ]}
              />
              <input
                type="text"
                aria-label="Date filter"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value)
                  setPage(0)
                }}
                placeholder="Date e.g. 23 Dec"
                className="h-9 w-32 rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground outline-none focus:border-brand/60"
              />
            </div>
          }
        />

        <div className="mt-4 overflow-x-auto">
          {paged.length === 0 ? (
            <EmptyState
              icon={FileClock}
              title="No audit records match your filters"
              description="Reset filters to view the full immutable activity history."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setUserFilter('All')
                    setRoleFilter('All')
                    setModuleFilter('All')
                    setActionTypeFilter('All')
                    setOutcomeFilter('All')
                    setEventFilter('All')
                    setDateFilter('')
                  }}
                  className="h-8 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-tonal"
                >
                  Reset filters
                </button>
              }
            />
          ) : (
            <table className="w-full min-w-[1120px] text-left text-[13px]">
              <thead>
                <tr className="border-y border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                  <th className="px-5 py-2.5 font-medium">Reference</th>
                  <th className="px-3 py-2.5 font-medium">Date & Time</th>
                  <th className="px-3 py-2.5 font-medium">User & Role</th>
                  <th className="px-3 py-2.5 font-medium">Action</th>
                  <th className="px-3 py-2.5 font-medium">Module</th>
                  <th className="px-3 py-2.5 font-medium">Related Record</th>
                  <th className="px-3 py-2.5 font-medium">IP / Device</th>
                  <th className="px-5 py-2.5 font-medium">Outcome</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((l) => (
                  <tr
                    key={l.reference}
                    onClick={() => setSelected(l)}
                    className="cursor-pointer border-b border-border last:border-0 hover:bg-tonal"
                  >
                    <td className="px-5 py-3 font-mono text-xs text-foreground">{l.reference}</td>
                    <td className="px-3 py-3 whitespace-nowrap text-xs text-muted-foreground">{l.timestamp}</td>
                    <td className="px-3 py-3">
                      <span className="block font-medium">{l.actor}</span>
                      <span className="block text-[11px] text-subtle">{l.role}</span>
                    </td>
                    <td className="px-3 py-3 text-foreground">{l.action}</td>
                    <td className="px-3 py-3"><StatusPill tone="neutral">{l.module}</StatusPill></td>
                    <td className="max-w-[200px] truncate px-3 py-3 text-xs text-muted-foreground">{l.relatedRecord}</td>
                    <td className="px-3 py-3 font-mono text-[11px] text-subtle">{l.ipOrDevice}</td>
                    <td className="px-5 py-3"><StatusPill tone={outcomeTone(l.outcome)} dot>{l.outcome}</StatusPill></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <DataTablePagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
      </Panel>

      {/* Read-only Audit Record Detail Modal */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-lg">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-subtle">{selected.reference}</span>
                  <StatusPill tone={outcomeTone(selected.outcome)} dot>{selected.outcome}</StatusPill>
                </div>
                <DialogTitle className="mt-2">{selected.action}</DialogTitle>
                <DialogDescription>{selected.timestamp}</DialogDescription>
              </DialogHeader>
              <DialogBody className="flex flex-col gap-4">
                <dl className="grid gap-3 sm:grid-cols-2">
                  <DetailKv label="Actor" value={selected.actor} />
                  <DetailKv label="Role" value={selected.role} />
                  <DetailKv label="Module" value={selected.module} />
                  <DetailKv label="Affected Record" value={selected.relatedRecord} />
                  <DetailKv label="IP / Client Device" value={selected.ipOrDevice} mono />
                  <DetailKv label="Related Event" value={selected.relatedEvent ?? 'N/A'} />
                </dl>
                {(selected.previousValue || selected.newValue) && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-border bg-tonal/60 p-3 text-xs">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-subtle">Previous Value</p>
                      <p className="mt-1 font-mono text-foreground">{selected.previousValue ?? '—'}</p>
                    </div>
                    <div className="rounded-xl border border-brand/30 bg-lime/10 p-3 text-xs">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-ink">New Value</p>
                      <p className="mt-1 font-mono text-foreground">{selected.newValue ?? '—'}</p>
                    </div>
                  </div>
                )}
                <div className="rounded-xl border border-border bg-tonal/40 p-3.5 text-xs">
                  <p className="font-semibold text-foreground">Supporting Context</p>
                  <p className="mt-1 leading-relaxed text-muted-foreground">{selected.context}</p>
                </div>
              </DialogBody>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
