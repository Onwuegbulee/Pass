'use client'

import { useMemo, useState } from 'react'
import {
  BarChart3,
  Building2,
  CalendarDays,
  Download,
  FileSpreadsheet,
  Printer,
  ScanLine,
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
import { usePassOps } from '@/components/providers/pass-ops-provider'
import { Panel, PanelHeader } from '@/components/dashboard/panel'
import { FilterSelect, FormField, OpsPageHeader, fieldInputClass } from '@/components/ops/ops-primitives'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { downloadCsv, triggerPrintableReport } from '@/lib/export'
import { formatNaira, formatNumber } from '@/lib/format'
import { salesSeries } from '@/lib/data'
import { cn } from '@/lib/utils'

interface ReportDef {
  id: string
  category: 'Platform reports' | 'Event reports' | 'Financial reports' | 'Operational reports'
  title: string
  description: string
}

const REPORT_CATALOG: ReportDef[] = [
  { id: 'platform-perf', category: 'Platform reports', title: 'Platform performance', description: 'Cross-platform ticket velocity, gross volume, and revenue growth.' },
  { id: 'total-events', category: 'Platform reports', title: 'Total events', description: 'Lifecycle breakdown across live, upcoming, completed, and pending events.' },
  { id: 'org-growth', category: 'Platform reports', title: 'Organiser growth', description: 'Verified, onboarding, and suspended organiser counts and sales.' },
  { id: 'ticket-sales', category: 'Platform reports', title: 'Ticket sales', description: 'Daily ticket issuance and gross volume trajectory.' },
  { id: 'platform-rev', category: 'Platform reports', title: 'Platform revenue', description: 'Blended PASS commission and buyer service fee generation.' },
  { id: 'event-sales', category: 'Event reports', title: 'Event sales performance', description: 'Sell-through %, remaining inventory, and gross sales by event.' },
  { id: 'tier-perf', category: 'Event reports', title: 'Ticket category performance', description: 'Regular, VIP, Table & Early Bird conversion mix.' },
  { id: 'event-reg', category: 'Event reports', title: 'Event registration', description: 'Free vs paid registrations across active events.' },
  { id: 'event-att', category: 'Event reports', title: 'Event attendance', description: 'Registered vs checked-in attendance comparison.' },
  { id: 'checkin-perf', category: 'Event reports', title: 'Check-in performance', description: 'Gate admission rate and scan completion metrics.' },
  { id: 'fin-gross', category: 'Financial reports', title: 'Gross sales', description: 'Total checkout receipts across payment methods.' },
  { id: 'fin-fees', category: 'Financial reports', title: 'Platform fees', description: 'Commission and buyer fee totals per event.' },
  { id: 'fin-payables', category: 'Financial reports', title: 'Organiser payables', description: 'Net organiser earnings, settled amounts, and outstanding balances.' },
  { id: 'fin-settlements', category: 'Financial reports', title: 'Settlements', description: 'Disbursed, scheduled, and held settlement batches.' },
  { id: 'fin-refunds', category: 'Financial reports', title: 'Refunds', description: 'Refund volume, approval states, and reason distribution.' },
  { id: 'fin-recon', category: 'Financial reports', title: 'Reconciliation', description: 'Gateway vs PASS ledger variance summary.' },
  { id: 'ops-scanners', category: 'Operational reports', title: 'Scanner activity', description: 'Terminal scan throughput and battery/sync readiness.' },
  { id: 'ops-gates', category: 'Operational reports', title: 'Gate performance', description: 'Check-ins per gate and peak arrival load.' },
  { id: 'ops-dups', category: 'Operational reports', title: 'Duplicate scans', description: 'Blocked duplicate credential attempts across gates.' },
  { id: 'ops-support', category: 'Operational reports', title: 'Support cases', description: 'Ticket volume by category, priority, and resolution status.' },
  { id: 'ops-readiness', category: 'Operational reports', title: 'Event readiness', description: 'Pre-event checklist completion and critical blocker exposure.' },
]

export function ReportsModule() {
  const { events, organisers, orders, scanners, supportCases, readiness, settlements, refunds } =
    usePassOps()

  const [activeId, setActiveId] = useState<string>('platform-perf')
  const [dateRange, setDateRange] = useState('30d')
  const [eventFilter, setEventFilter] = useState('All')
  const [organiserFilter, setOrganiserFilter] = useState('All')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [txnStatusFilter, setTxnStatusFilter] = useState('All')
  const [tierFilter, setTierFilter] = useState('All')

  const [exportOpen, setExportOpen] = useState(false)
  const [exportFormat, setExportFormat] = useState<'csv' | 'pdf'>('csv')
  const [exportScope, setExportScope] = useState<'current_report' | 'full_filtered'>('current_report')

  const activeReport = REPORT_CATALOG.find((r) => r.id === activeId) ?? REPORT_CATALOG[0]

  const filteredEvents = useMemo(
    () =>
      events.filter((e) => {
        if (eventFilter !== 'All' && e.id !== eventFilter) return false
        if (organiserFilter !== 'All' && e.organiserId !== organiserFilter) return false
        if (categoryFilter !== 'All' && e.category !== categoryFilter) return false
        return true
      }),
    [events, eventFilter, organiserFilter, categoryFilter],
  )

  const reportPayload = useMemo(() => {
    const days = dateRange === '7d' ? 7 : dateRange === '90d' ? 90 : 30
    const trend = salesSeries.slice(-days)

    if (activeReport.category === 'Operational reports') {
      const headers = ['Device / Case / Event', 'Metric', 'Value', 'Status']
      const rows: (string | number)[][] =
        activeReport.id === 'ops-support'
          ? supportCases.map((c) => [c.reference, c.category, c.priority, c.status])
          : activeReport.id === 'ops-readiness'
            ? readiness.map((r) => [
                r.eventTitle,
                `${r.items.filter((i) => i.status === 'Completed').length}/${r.items.length}`,
                r.assignedOfficer,
                r.items.some((i) => i.criticalBlocker && i.status !== 'Completed') ? 'Blocked' : 'On Track',
              ])
            : scanners.map((s) => [s.id, s.gateName ?? 'Unassigned', `${s.scansToday} scans (${s.duplicateBlocked} dup)`, s.status])

      return {
        kpis: [
          { label: 'Active Scanners', value: formatNumber(scanners.filter((s) => s.status === 'Online').length) },
          { label: 'Duplicates Blocked', value: formatNumber(scanners.reduce((a, b) => a + b.duplicateBlocked, 0)) },
          { label: 'Open Support Cases', value: formatNumber(supportCases.filter((c) => c.status !== 'Resolved').length) },
        ],
        chartData: scanners.map((s) => ({ name: s.id, primary: s.scansToday })),
        chartLabel: 'Scans per Terminal',
        headers,
        rows,
      }
    }

    if (activeReport.category === 'Financial reports') {
      const headers = ['Reference', 'Organiser / Order', 'Gross / Amount (NGN)', 'Status']
      const rows: (string | number)[][] =
        activeReport.id === 'fin-refunds'
          ? refunds.map((r) => [r.reference, r.buyerName, formatNaira(r.amount), r.processingStatus])
          : activeReport.id === 'fin-settlements'
            ? settlements.map((s) => [s.reference, s.organiserName, formatNaira(s.amount), s.paymentStatus])
            : organisers
                .filter((o) => o.grossSales > 0)
                .map((o) => [o.registrationNumber, o.name, formatNaira(o.grossSales), o.verificationStatus])

      return {
        kpis: [
          { label: 'Gross Volume', value: formatNaira(organisers.reduce((s, o) => s + o.grossSales, 0)) },
          { label: 'Settled Payouts', value: formatNaira(settlements.filter((s) => s.paymentStatus === 'Paid').reduce((a, s) => a + s.amount, 0)) },
          { label: 'Processed Refunds', value: formatNaira(refunds.filter((r) => r.processingStatus === 'Processed').reduce((a, r) => a + r.amount, 0)) },
        ],
        chartData: trend.map((p) => ({ name: p.label, primary: p.revenue })),
        chartLabel: 'Daily Gross Revenue (NGN)',
        headers,
        rows,
      }
    }

    const headers = ['Event', 'Organiser', 'Category', 'Sold / Capacity', 'Gross Revenue', 'Status']
    const rows: (string | number)[][] = filteredEvents.map((e) => {
      const sold = e.tiers
        .filter((t) => tierFilter === 'All' || t.name === tierFilter)
        .reduce((s, t) => s + t.sold, 0)
      const cap = e.tiers
        .filter((t) => tierFilter === 'All' || t.name === tierFilter)
        .reduce((s, t) => s + t.capacity, 0)
      const rev = e.tiers
        .filter((t) => tierFilter === 'All' || t.name === tierFilter)
        .reduce((s, t) => s + t.sold * t.price, 0)
      return [e.title, e.organiserName, e.category, `${formatNumber(sold)} / ${formatNumber(cap)}`, rev === 0 ? 'Free' : formatNaira(rev), e.status]
    })

    const filteredOrderCount = orders.filter(
      (o) => txnStatusFilter === 'All' || o.paymentStatus === txnStatusFilter,
    ).length

    return {
      kpis: [
        { label: 'Events in Scope', value: formatNumber(filteredEvents.length) },
        { label: 'Matching Orders', value: formatNumber(filteredOrderCount) },
        { label: 'Period Gross', value: formatNaira(trend.reduce((s, p) => s + p.revenue, 0)) },
      ],
      chartData: trend.map((p) => ({ name: p.label, primary: p.revenue })),
      chartLabel: 'Revenue Trend (NGN)',
      headers,
      rows,
    }
  }, [activeReport, dateRange, filteredEvents, organisers, orders, scanners, supportCases, readiness, settlements, refunds, txnStatusFilter, tierFilter])

  function runExport() {
    if (exportFormat === 'csv') {
      downloadCsv(
        `pass-report-${activeReport.id}.csv`,
        reportPayload.headers,
        reportPayload.rows,
      )
      toast.success(`Exported ${activeReport.title} as CSV`)
    } else {
      const ok = triggerPrintableReport(
        activeReport.title,
        `Period: ${dateRange.toUpperCase()} · Scope: ${exportScope === 'current_report' ? 'Active Report Table' : 'Full Filtered View'} · Generated 23 Dec 2026 WAT`,
        reportPayload.headers,
        reportPayload.rows,
      )
      if (!ok) toast.error('Pop-up blocked — allow pop-ups to print PDF report')
      else toast.success('Opened print/PDF report view')
    }
    setExportOpen(false)
  }

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-6 md:px-6 md:py-8 xl:px-8">
      <OpsPageHeader
        eyebrow="Business · Intelligence & Exports"
        title="Reports & Analytics"
        description="Structured platform, event, financial, and operational reporting with configurable filters and local CSV/PDF exports."
        actions={
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-lime px-3.5 text-[13px] font-semibold text-on-lime hover:bg-lime/85"
          >
            <Download className="size-4" />
            Export report
          </button>
        }
      />

      {/* Global Report Filters */}
      <Panel className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect
            label="Date range"
            value={dateRange}
            onChange={setDateRange}
            options={[
              { value: '7d', label: 'Last 7 days' },
              { value: '30d', label: 'Last 30 days' },
              { value: '90d', label: 'Last 90 days' },
            ]}
          />
          <FilterSelect
            label="Event"
            value={eventFilter}
            onChange={setEventFilter}
            options={[
              { value: 'All', label: 'All events' },
              ...events.map((e) => ({ value: e.id, label: e.title })),
            ]}
          />
          <FilterSelect
            label="Organiser"
            value={organiserFilter}
            onChange={setOrganiserFilter}
            options={[
              { value: 'All', label: 'All organisers' },
              ...organisers.map((o) => ({ value: o.id, label: o.name })),
            ]}
          />
          <FilterSelect
            label="Event category"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[
              { value: 'All', label: 'All categories' },
              { value: 'Business', label: 'Business' },
              { value: 'Music', label: 'Music' },
              { value: 'Technology', label: 'Technology' },
              { value: 'Faith', label: 'Faith' },
            ]}
          />
          <FilterSelect
            label="Transaction status"
            value={txnStatusFilter}
            onChange={setTxnStatusFilter}
            options={[
              { value: 'All', label: 'All transaction states' },
              { value: 'Successful', label: 'Successful' },
              { value: 'Pending', label: 'Pending' },
              { value: 'Failed', label: 'Failed' },
              { value: 'Refunded', label: 'Refunded' },
            ]}
          />
          <FilterSelect
            label="Ticket category"
            value={tierFilter}
            onChange={setTierFilter}
            options={[
              { value: 'All', label: 'All ticket tiers' },
              { value: 'Regular', label: 'Regular' },
              { value: 'VIP', label: 'VIP' },
              { value: 'Table & Group', label: 'Table & Group' },
              { value: 'Early Bird', label: 'Early Bird' },
            ]}
          />
        </div>
      </Panel>

      <div className="grid gap-5 xl:grid-cols-[290px_minmax(0,1fr)]">
        {/* Report Category Navigator */}
        <Panel className="h-fit p-4">
          {(['Platform reports', 'Event reports', 'Financial reports', 'Operational reports'] as const).map((cat) => {
            const Icon =
              cat === 'Platform reports'
                ? Building2
                : cat === 'Event reports'
                  ? CalendarDays
                  : cat === 'Financial reports'
                    ? Wallet
                    : ScanLine
            return (
              <div key={cat} className="mb-4 last:mb-0">
                <p className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">
                  <Icon className="size-3.5" /> {cat}
                </p>
                <ul className="flex flex-col gap-0.5">
                  {REPORT_CATALOG.filter((r) => r.category === cat).map((rep) => (
                    <li key={rep.id}>
                      <button
                        type="button"
                        onClick={() => setActiveId(rep.id)}
                        className={cn(
                          'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors',
                          rep.id === activeReport.id
                            ? 'bg-lime font-semibold text-on-lime'
                            : 'text-muted-foreground hover:bg-tonal hover:text-foreground',
                        )}
                      >
                        {rep.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </Panel>

        {/* Active Report Detail Workspace */}
        <Panel className="min-w-0 p-5">
          <PanelHeader
            icon={BarChart3}
            title={activeReport.title}
            description={activeReport.description}
            className="px-0 pt-0"
            actions={
              <span className="text-[11px] text-subtle">
                Period: {dateRange.toUpperCase()} · Last generated 23 Dec 2026, 14:20 WAT
              </span>
            }
          />

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {reportPayload.kpis.map((k) => (
              <div key={k.label} className="rounded-xl border border-border bg-tonal/50 p-3.5">
                <p className="text-xs text-muted-foreground">{k.label}</p>
                <p className="mt-1 font-display text-xl font-extrabold tabular">{k.value}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-xl border border-border bg-tonal/30 p-4">
            <p className="font-display text-sm font-bold">{reportPayload.chartLabel}</p>
            <div className="mt-3 h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {activeReport.category === 'Operational reports' ? (
                  <BarChart data={reportPayload.chartData}>
                    <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
                    <XAxis dataKey="name" tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} tickLine={false} axisLine={false} />
                    <Tooltip />
                    <Bar dataKey="primary" name="Scans" fill="var(--lime)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                ) : (
                  <AreaChart data={reportPayload.chartData}>
                    <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
                    <XAxis dataKey="name" tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
                    <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatNaira(v, { compact: true })} width={56} />
                    <Tooltip formatter={(val) => formatNaira(Number(val ?? 0))} />
                    <Area type="monotone" dataKey="primary" name="Amount" stroke="var(--brand)" fill="var(--chart-1)" fillOpacity={0.2} strokeWidth={2} />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-border bg-tonal/50 text-[11px] uppercase tracking-[0.08em] text-subtle">
                  {reportPayload.headers.map((h) => (
                    <th key={h} className="px-4 py-2.5 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {reportPayload.rows.map((row, idx) => (
                  <tr key={idx} className="border-b border-border last:border-0 hover:bg-tonal/40">
                    {row.map((cell, ci) => (
                      <td key={ci} className="px-4 py-2.5 tabular">{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Export Report Configuration</DialogTitle>
            <DialogDescription>{activeReport.title} ({activeReport.category})</DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            <FormField label="Export format">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setExportFormat('csv')}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold',
                    exportFormat === 'csv' ? 'border-brand bg-lime/20 text-brand-ink' : 'border-border bg-tonal/40',
                  )}
                >
                  <FileSpreadsheet className="size-4" /> CSV Spreadsheet
                </button>
                <button
                  type="button"
                  onClick={() => setExportFormat('pdf')}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold',
                    exportFormat === 'pdf' ? 'border-brand bg-lime/20 text-brand-ink' : 'border-border bg-tonal/40',
                  )}
                >
                  <Printer className="size-4" /> Printable PDF
                </button>
              </div>
            </FormField>
            <FormField label="Report scope">
              <select value={exportScope} onChange={(e) => setExportScope(e.target.value as typeof exportScope)} className={fieldInputClass}>
                <option value="current_report">Selected report ({reportPayload.rows.length} rows)</option>
                <option value="full_filtered">All filtered records in period ({dateRange})</option>
              </select>
            </FormField>
          </DialogBody>
          <DialogFooter>
            <button type="button" onClick={() => setExportOpen(false)} className="h-9 rounded-lg border border-border px-3.5 text-xs font-medium">Cancel</button>
            <button type="button" onClick={runExport} className="h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">Download Export</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
