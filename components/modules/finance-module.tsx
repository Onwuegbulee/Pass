'use client'

import { useMemo, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  BadgeDollarSign,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Info,
  Landmark,
  RotateCcw,
  Scale,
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
import { Panel, PanelHeader, StatusPill, type StatusTone } from '@/components/dashboard/panel'
import {
  DetailKv,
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
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { downloadCsv } from '@/lib/export'
import { formatNaira } from '@/lib/format'
import { salesSeries } from '@/lib/data'
import type { RefundRecord, SettlementRecord } from '@/lib/ops-types'

function approvalTone(s: string): StatusTone {
  if (s === 'Approved' || s === 'Paid' || s === 'Processed' || s === 'Posted') return 'success'
  if (s === 'Pending Review' || s === 'Scheduled' || s === 'Pending') return 'warning'
  if (s === 'On Hold' || s === 'Held' || s === 'Rejected' || s === 'Declined' || s === 'Reversed') return 'error'
  return 'neutral'
}

export function FinanceModule() {
  const { ledger, settlements, setSettlements, refunds, setRefunds, organisers, events, appendAuditLog } =
    usePassOps()

  const [tab, setTab] = useState<'overview' | 'ledger' | 'payables' | 'settlements' | 'refunds'>('overview')
  const [rangeDays, setRangeDays] = useState<'7' | '30' | '90'>('30')
  const [ledgerQuery, setLedgerQuery] = useState('')
  const [ledgerType, setLedgerType] = useState('All')

  const [inspectSettlement, setInspectSettlement] = useState<SettlementRecord | null>(null)
  const [confirmFinance, setConfirmFinance] = useState<{
    kind: 'approve_settlement' | 'reject_settlement' | 'approve_refund' | 'reject_refund'
    ref: string
    label: string
    amount: number
  } | null>(null)

  const summary = useMemo(() => {
    const grossSales = organisers.reduce((s, o) => s + o.grossSales, 0)
    const platformCommission = Math.round(grossSales * 0.05)
    const buyerServiceFees = Math.round(grossSales * 0.017)
    const gatewayFees = Math.round(grossSales * 0.015)
    const refundTotal = refunds
      .filter((r) => r.processingStatus === 'Processed')
      .reduce((s, r) => s + r.amount, 0)
    const totalPayable = organisers.reduce((s, o) => s + o.netPayable, 0)
    const settledDone = settlements
      .filter((s) => s.paymentStatus === 'Paid')
      .reduce((acc, s) => acc + s.amount, 0)
    const pendingSettlement = settlements
      .filter((s) => s.paymentStatus === 'Scheduled' || s.paymentStatus === 'Held')
      .reduce((acc, s) => acc + s.amount, 0)

    return {
      grossSales,
      platformCommission,
      buyerServiceFees,
      gatewayFees,
      refundTotal,
      organiserPayableBalance: Math.max(0, totalPayable - settledDone),
      settledDone,
      pendingSettlement,
    }
  }, [organisers, refunds, settlements])

  const kpis = [
    { id: 'gross', label: 'Gross ticket sales', value: formatNaira(summary.grossSales), hint: 'Total buyer checkout volume (not PASS cash)', icon: Wallet },
    { id: 'comm', label: 'Platform commission', value: formatNaira(summary.platformCommission), hint: 'Configurable 5.0% estimate', accent: 'lime' as const, icon: BadgeDollarSign },
    { id: 'svc', label: 'Buyer service fees', value: formatNaira(summary.buyerServiceFees), hint: 'Checkout fee component', icon: ArrowUpRight },
    { id: 'gw', label: 'Payment gateway fees', value: formatNaira(summary.gatewayFees), hint: 'Paystack processing charges', icon: ArrowDownLeft },
    { id: 'ref', label: 'Processed refunds', value: formatNaira(summary.refundTotal), accent: 'error' as const, icon: RotateCcw },
    { id: 'pay', label: 'Organiser payable balance', value: formatNaira(summary.organiserPayableBalance), hint: 'Net owed to verified organisers', accent: 'warning' as const, icon: Building2 },
    { id: 'done', label: 'Settlements completed', value: formatNaira(summary.settledDone), accent: 'success' as const, icon: CheckCircle2 },
    { id: 'pend', label: 'Pending / held settlements', value: formatNaira(summary.pendingSettlement), accent: 'warning' as const, icon: Clock },
  ]

  const chartSeries = useMemo(() => {
    const slice = salesSeries.slice(-Number(rangeDays))
    return slice.map((p) => ({
      label: p.label,
      grossSales: p.revenue,
      platformRevenue: Math.round(p.revenue * 0.067),
      refunds: Math.round(p.revenue * 0.012),
    }))
  }, [rangeDays])

  const eventRevBars = useMemo(
    () =>
      events
        .map((e) => ({
          name: e.title.split(' ').slice(0, 3).join(' '),
          gross: e.tiers.reduce((s, t) => s + t.sold * t.price, 0),
        }))
        .filter((e) => e.gross > 0),
    [events],
  )

  const organiserRevBars = useMemo(
    () =>
      organisers
        .filter((o) => o.grossSales > 0)
        .map((o) => ({ name: o.name.split(' ').slice(0, 2).join(' '), gross: o.grossSales })),
    [organisers],
  )

  const methodDist = [
    { method: 'Card (Paystack)', share: 58 },
    { method: 'Bank Transfer', share: 29 },
    { method: 'USSD', share: 9 },
    { method: 'Free / Wallet', share: 4 },
  ]

  const filteredLedger = useMemo(() => {
    const q = ledgerQuery.trim().toLowerCase()
    return ledger.filter((l) => {
      if (ledgerType !== 'All' && l.entryType !== ledgerType) return false
      if (!q) return true
      return (
        l.reference.toLowerCase().includes(q) ||
        l.eventTitle.toLowerCase().includes(q) ||
        l.organiserName.toLowerCase().includes(q) ||
        l.description.toLowerCase().includes(q)
      )
    })
  }, [ledger, ledgerQuery, ledgerType])

  function handleConfirmFinance(reason?: string) {
    if (!confirmFinance) return
    const { kind, ref, label } = confirmFinance

    if (kind === 'approve_settlement' || kind === 'reject_settlement') {
      const approved = kind === 'approve_settlement'
      setSettlements((prev) =>
        prev.map((s) =>
          s.reference === ref
            ? {
                ...s,
                approvalStatus: approved ? 'Approved' : 'Rejected',
                paymentStatus: approved ? 'Paid' : 'Cancelled',
                history: [
                  ...s.history,
                  {
                    date: 'Just now',
                    actor: 'Daniel Onwuegbule',
                    note: `${approved ? 'Approved' : 'Rejected'} settlement review. ${reason ?? ''}`,
                  },
                ],
              }
            : s,
        ),
      )
    } else {
      const approved = kind === 'approve_refund'
      setRefunds((prev) =>
        prev.map((r) =>
          r.reference === ref
            ? {
                ...r,
                approvalStatus: approved ? 'Approved' : 'Rejected',
                processingStatus: approved ? 'Processed' : 'Declined',
                history: [
                  ...r.history,
                  {
                    date: 'Just now',
                    actor: 'Daniel Onwuegbule',
                    note: `${approved ? 'Approved' : 'Rejected'} refund request. ${reason ?? ''}`,
                  },
                ],
              }
            : r,
        ),
      )
    }

    appendAuditLog({
      actor: 'Daniel Onwuegbule',
      role: 'Operations Manager',
      action: `${kind.replace('_', ' ')} (${ref})`,
      actionType: 'Financial',
      module: 'Finance',
      relatedRecord: `${ref} (${label})`,
      ipOrDevice: 'PASS Ops Web',
      outcome: 'Success',
      context: reason ?? 'Financial workflow review recorded (frontend demo — no money moved).',
    })
    toast.success('Financial decision logged', { description: `${ref} · Audit trail updated.` })
  }

  function exportFinanceCsv() {
    downloadCsv(
      'pass-finance-ledger.csv',
      ['Entry Ref', 'Date', 'Event', 'Organiser', 'Type', 'Description', 'Debit (NGN)', 'Credit (NGN)', 'Balance (NGN)', 'Status'],
      filteredLedger.map((l) => [
        l.reference,
        l.date,
        l.eventTitle,
        l.organiserName,
        l.entryType,
        l.description,
        l.debit,
        l.credit,
        l.balance,
        l.status,
      ]),
    )
    toast.success('Financial ledger exported to CSV')
  }

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-6 md:px-6 md:py-8 xl:px-8">
      <OpsPageHeader
        eyebrow="Business · Financial Reconciliation"
        title="Finance"
        description="Track platform fees, organiser payables, settlement holds, refunds, and ledger reconciliation in NGN."
        actions={
          <button
            type="button"
            onClick={exportFinanceCsv}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-lime px-3.5 text-[13px] font-semibold text-on-lime hover:bg-lime/85"
          >
            <Download className="size-4" />
            Export financial report
          </button>
        }
      />

      {/* Regulatory & accounting clarity banner */}
      <div className="flex items-start gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-brand-ink" />
        <p>
          <strong className="text-foreground">Accounting separation:</strong> Gross Ticket Sales reflect buyer checkout volume settled through licensed payment partners (Paystack) and are not PASS revenue or unrestricted cash. All approval actions below are frontend operational reviews and do not move live funds.
        </p>
      </div>

      <KpiGrid items={kpis} columns={8} />

      <Panel className="p-0 overflow-hidden">
        <div className="px-5 pt-2">
          <SectionTabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'overview', label: 'Financial Breakdown' },
              { id: 'ledger', label: 'Financial Ledger', badge: ledger.length },
              { id: 'payables', label: 'Organiser Payables' },
              { id: 'settlements', label: 'Settlements', badge: settlements.length },
              { id: 'refunds', label: 'Refunds', badge: refunds.length },
            ]}
          />
        </div>

        {tab === 'overview' && (
          <div className="flex flex-col gap-5 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold">Revenue, Gross Sales & Refund Trends</h2>
                <p className="text-xs text-muted-foreground">Compare gross checkout volume against PASS blended fee revenue</p>
              </div>
              <FilterSelect
                label="Date range"
                value={rangeDays}
                onChange={(v) => setRangeDays(v as '7' | '30' | '90')}
                options={[
                  { value: '7', label: 'Last 7 days' },
                  { value: '30', label: 'Last 30 days' },
                  { value: '90', label: 'Last 90 days' },
                ]}
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-border bg-tonal/30 p-4">
                <p className="font-display text-sm font-bold">Gross Sales vs Platform Revenue (NGN)</p>
                <div className="mt-3 h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartSeries}>
                      <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
                      <XAxis dataKey="label" tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
                      <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatNaira(v, { compact: true })} width={56} />
                      <Tooltip formatter={(val) => formatNaira(Number(val ?? 0))} />
                      <Area type="monotone" dataKey="grossSales" name="Gross Sales" stroke="var(--chart-2)" fill="var(--chart-2)" fillOpacity={0.08} strokeWidth={1.75} />
                      <Area type="monotone" dataKey="platformRevenue" name="Platform Revenue" stroke="var(--brand)" fill="var(--chart-1)" fillOpacity={0.22} strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-tonal/30 p-4">
                <p className="font-display text-sm font-bold">Gross Revenue by Event (NGN)</p>
                <div className="mt-3 h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={eventRevBars}>
                      <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
                      <XAxis dataKey="name" tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatNaira(v, { compact: true })} width={56} />
                      <Tooltip formatter={(val) => formatNaira(Number(val ?? 0))} />
                      <Bar dataKey="gross" name="Gross Sales" fill="var(--lime)" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-tonal/30 p-4">
                <p className="font-display text-sm font-bold">Revenue by Organiser</p>
                <div className="mt-3 h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={organiserRevBars} layout="vertical">
                      <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 4" />
                      <XAxis type="number" tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} tickFormatter={(v: number) => formatNaira(v, { compact: true })} />
                      <YAxis type="category" dataKey="name" tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} width={110} />
                      <Tooltip formatter={(val) => formatNaira(Number(val ?? 0))} />
                      <Bar dataKey="gross" name="Gross Sales" fill="var(--brand)" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-tonal/30 p-4">
                <p className="font-display text-sm font-bold">Payment Method Distribution & Refund Trend</p>
                <ul className="mt-4 flex flex-col gap-3">
                  {methodDist.map((m) => (
                    <li key={m.method} className="flex flex-col gap-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-medium text-foreground">{m.method}</span>
                        <span className="tabular font-semibold">{m.share}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded bg-tonal">
                        <div className="h-full rounded bg-lime" style={{ width: `${m.share}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {tab === 'ledger' && (
          <div>
            <PanelHeader
              icon={Scale}
              title="General Financial Ledger"
              description="Immutable accounting entries across ticket sales, commissions, gateway fees, refunds, and payouts"
              actions={
                <div className="flex flex-wrap gap-2">
                  <SearchField value={ledgerQuery} onChange={setLedgerQuery} placeholder="Search ref, event, organiser…" className="w-56" />
                  <FilterSelect
                    label="Entry type"
                    value={ledgerType}
                    onChange={setLedgerType}
                    options={[
                      { value: 'All', label: 'All entry types' },
                      { value: 'Ticket Sale', label: 'Ticket Sale' },
                      { value: 'Platform Commission', label: 'Platform Commission' },
                      { value: 'Buyer Service Fee', label: 'Buyer Service Fee' },
                      { value: 'Gateway Fee', label: 'Gateway Fee' },
                      { value: 'Refund', label: 'Refund' },
                      { value: 'Settlement', label: 'Settlement' },
                    ]}
                  />
                </div>
              }
            />
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-[13px]">
                <thead>
                  <tr className="border-y border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                    <th className="px-5 py-2.5 font-medium">Entry Ref</th>
                    <th className="px-3 py-2.5 font-medium">Date</th>
                    <th className="px-3 py-2.5 font-medium">Event & Organiser</th>
                    <th className="px-3 py-2.5 font-medium">Type</th>
                    <th className="px-3 py-2.5 font-medium">Description</th>
                    <th className="px-3 py-2.5 text-right font-medium">Debit</th>
                    <th className="px-3 py-2.5 text-right font-medium">Credit</th>
                    <th className="px-3 py-2.5 text-right font-medium">Balance</th>
                    <th className="px-5 py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLedger.map((l) => (
                    <tr key={l.reference} className="border-b border-border last:border-0 hover:bg-tonal">
                      <td className="px-5 py-3 font-mono text-xs">{l.reference}</td>
                      <td className="px-3 py-3 text-xs text-muted-foreground">{l.date}</td>
                      <td className="px-3 py-3">
                        <span className="block text-foreground">{l.eventTitle}</span>
                        <span className="block text-xs text-subtle">{l.organiserName}</span>
                      </td>
                      <td className="px-3 py-3"><StatusPill tone="neutral">{l.entryType}</StatusPill></td>
                      <td className="px-3 py-3 text-xs text-muted-foreground">{l.description}</td>
                      <td className="px-3 py-3 text-right tabular text-error">{l.debit > 0 ? formatNaira(l.debit) : '—'}</td>
                      <td className="px-3 py-3 text-right tabular text-success">{l.credit > 0 ? formatNaira(l.credit) : '—'}</td>
                      <td className="px-3 py-3 text-right font-display font-bold tabular">{formatNaira(l.balance)}</td>
                      <td className="px-5 py-3"><StatusPill tone={approvalTone(l.status)}>{l.status}</StatusPill></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'payables' && (
          <div className="overflow-x-auto pt-3">
            <table className="w-full min-w-[980px] text-left text-[13px]">
              <thead>
                <tr className="border-y border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                  <th className="px-5 py-2.5 font-medium">Organiser</th>
                  <th className="px-3 py-2.5 text-right font-medium">Gross Sales</th>
                  <th className="px-3 py-2.5 text-right font-medium">Platform Fees</th>
                  <th className="px-3 py-2.5 text-right font-medium">Gateway Charges</th>
                  <th className="px-3 py-2.5 text-right font-medium">Refund Deductions</th>
                  <th className="px-3 py-2.5 text-right font-medium">Net Payable</th>
                  <th className="px-3 py-2.5 text-right font-medium">Settled</th>
                  <th className="px-3 py-2.5 text-right font-medium">Outstanding</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {organisers
                  .filter((o) => o.grossSales > 0)
                  .map((o) => {
                    const pFee = Math.round(o.grossSales * 0.05)
                    const gFee = Math.round(o.grossSales * 0.015)
                    const refDed = o.id === 'org-rcc' ? 90_000 : 0
                    const out = Math.max(0, o.netPayable - o.settledAmount)
                    return (
                      <tr key={o.id} className="border-b border-border last:border-0 hover:bg-tonal">
                        <td className="px-5 py-3 font-medium">{o.name}</td>
                        <td className="px-3 py-3 text-right tabular">{formatNaira(o.grossSales)}</td>
                        <td className="px-3 py-3 text-right tabular text-muted-foreground">{formatNaira(pFee)}</td>
                        <td className="px-3 py-3 text-right tabular text-muted-foreground">{formatNaira(gFee)}</td>
                        <td className="px-3 py-3 text-right tabular text-error">{refDed > 0 ? formatNaira(refDed) : '₦0'}</td>
                        <td className="px-3 py-3 text-right font-display font-bold tabular">{formatNaira(o.netPayable)}</td>
                        <td className="px-3 py-3 text-right tabular text-success">{formatNaira(o.settledAmount)}</td>
                        <td className="px-3 py-3 text-right font-display font-bold tabular">{formatNaira(out)}</td>
                        <td className="px-5 py-3">
                          <StatusPill tone={out === 0 ? 'success' : o.id === 'org-dle' ? 'error' : 'warning'}>
                            {out === 0 ? 'Settled' : o.id === 'org-dle' ? 'On Hold' : 'Payable Due'}
                          </StatusPill>
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'settlements' && (
          <div className="overflow-x-auto pt-3">
            <table className="w-full min-w-[1040px] text-left text-[13px]">
              <thead>
                <tr className="border-y border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                  <th className="px-5 py-2.5 font-medium">Settlement Ref</th>
                  <th className="px-3 py-2.5 font-medium">Organiser</th>
                  <th className="px-3 py-2.5 font-medium">Event</th>
                  <th className="px-3 py-2.5 text-right font-medium">Amount</th>
                  <th className="px-3 py-2.5 font-medium">Period</th>
                  <th className="px-3 py-2.5 font-medium">Destination</th>
                  <th className="px-3 py-2.5 font-medium">Approval</th>
                  <th className="px-3 py-2.5 font-medium">Payment</th>
                  <th className="px-5 py-2.5 text-right font-medium">Controls</th>
                </tr>
              </thead>
              <tbody>
                {settlements.map((s) => (
                  <tr
                    key={s.reference}
                    onClick={() => setInspectSettlement(s)}
                    className="cursor-pointer border-b border-border last:border-0 hover:bg-tonal"
                  >
                    <td className="px-5 py-3 font-mono text-xs">{s.reference}</td>
                    <td className="px-3 py-3 font-medium">{s.organiserName}</td>
                    <td className="px-3 py-3 text-muted-foreground">{s.eventTitle}</td>
                    <td className="px-3 py-3 text-right font-display font-bold tabular">{formatNaira(s.amount)}</td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">{s.period}</td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">{s.destination}</td>
                    <td className="px-3 py-3"><StatusPill tone={approvalTone(s.approvalStatus)}>{s.approvalStatus}</StatusPill></td>
                    <td className="px-3 py-3"><StatusPill tone={approvalTone(s.paymentStatus)}>{s.paymentStatus}</StatusPill></td>
                    <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      {s.approvalStatus === 'Pending Review' || s.approvalStatus === 'On Hold' ? (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmFinance({
                                kind: 'approve_settlement',
                                ref: s.reference,
                                label: s.organiserName,
                                amount: s.amount,
                              })
                            }
                            className="h-7 rounded-md bg-lime px-2.5 text-xs font-semibold text-on-lime hover:bg-lime/85"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmFinance({
                                kind: 'reject_settlement',
                                ref: s.reference,
                                label: s.organiserName,
                                amount: s.amount,
                              })
                            }
                            className="h-7 rounded-md border border-error/40 bg-error/10 px-2.5 text-xs font-semibold text-error"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-subtle">Reviewed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'refunds' && (
          <div className="overflow-x-auto pt-3">
            <table className="w-full min-w-[1000px] text-left text-[13px]">
              <thead>
                <tr className="border-y border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                  <th className="px-5 py-2.5 font-medium">Refund Ref</th>
                  <th className="px-3 py-2.5 font-medium">Order Ref</th>
                  <th className="px-3 py-2.5 font-medium">Event & Buyer</th>
                  <th className="px-3 py-2.5 text-right font-medium">Amount</th>
                  <th className="px-3 py-2.5 font-medium">Reason</th>
                  <th className="px-3 py-2.5 font-medium">Requested</th>
                  <th className="px-3 py-2.5 font-medium">Approval</th>
                  <th className="px-3 py-2.5 font-medium">Processing</th>
                  <th className="px-5 py-2.5 text-right font-medium">Controls</th>
                </tr>
              </thead>
              <tbody>
                {refunds.map((r: RefundRecord) => (
                  <tr key={r.reference} className="border-b border-border last:border-0 hover:bg-tonal">
                    <td className="px-5 py-3 font-mono text-xs">{r.reference}</td>
                    <td className="px-3 py-3 font-mono text-xs text-brand-ink">{r.orderReference}</td>
                    <td className="px-3 py-3">
                      <span className="block font-medium">{r.buyerName}</span>
                      <span className="block text-xs text-muted-foreground">{r.eventTitle}</span>
                    </td>
                    <td className="px-3 py-3 text-right font-display font-bold tabular">{formatNaira(r.amount)}</td>
                    <td className="max-w-[200px] px-3 py-3 text-xs text-muted-foreground">{r.reason}</td>
                    <td className="px-3 py-3 text-xs text-subtle">{r.requestDate}</td>
                    <td className="px-3 py-3"><StatusPill tone={approvalTone(r.approvalStatus)}>{r.approvalStatus}</StatusPill></td>
                    <td className="px-3 py-3"><StatusPill tone={approvalTone(r.processingStatus)}>{r.processingStatus}</StatusPill></td>
                    <td className="px-5 py-3 text-right">
                      {r.approvalStatus === 'Pending Review' ? (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmFinance({
                                kind: 'approve_refund',
                                ref: r.reference,
                                label: r.buyerName,
                                amount: r.amount,
                              })
                            }
                            className="h-7 rounded-md bg-lime px-2.5 text-xs font-semibold text-on-lime"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmFinance({
                                kind: 'reject_refund',
                                ref: r.reference,
                                label: r.buyerName,
                                amount: r.amount,
                              })
                            }
                            className="h-7 rounded-md border border-error/40 bg-error/10 px-2.5 text-xs font-semibold text-error"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-subtle">Reviewed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Settlement Details & Approval History Modal */}
      <Dialog open={!!inspectSettlement} onOpenChange={(o) => !o && setInspectSettlement(null)}>
        <DialogContent className="max-w-lg">
          {inspectSettlement && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <Landmark className="size-4 text-muted-foreground" />
                  <span className="font-mono text-xs text-subtle">{inspectSettlement.reference}</span>
                </div>
                <DialogTitle className="mt-1">{inspectSettlement.organiserName}</DialogTitle>
                <DialogDescription>{inspectSettlement.eventTitle}</DialogDescription>
              </DialogHeader>
              <DialogBody className="flex flex-col gap-4">
                <dl className="grid gap-3 sm:grid-cols-2">
                  <DetailKv label="Amount" value={formatNaira(inspectSettlement.amount)} />
                  <DetailKv label="Destination" value={inspectSettlement.destination} />
                  <DetailKv label="Settlement Period" value={inspectSettlement.period} />
                  <DetailKv label="Approval / Payment" value={`${inspectSettlement.approvalStatus} / ${inspectSettlement.paymentStatus}`} />
                </dl>
                <div>
                  <p className="mb-2 font-display text-sm font-bold">Approval & Audit History</p>
                  <ul className="flex flex-col gap-2 text-xs">
                    {inspectSettlement.history.map((h, i) => (
                      <li key={i} className="rounded-lg border border-border bg-tonal/50 px-3 py-2">
                        <p className="font-medium text-foreground">{h.note}</p>
                        <p className="mt-0.5 text-[11px] text-subtle">{h.actor} · {h.date}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </DialogBody>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmFinance}
        onOpenChange={(o) => !o && setConfirmFinance(null)}
        title={`Confirm ${confirmFinance?.kind.replace('_', ' ') ?? ''}: ${confirmFinance?.ref ?? ''}`}
        description={`Amount: ${formatNaira(confirmFinance?.amount ?? 0)} (${confirmFinance?.label ?? ''}). Records an immutable finance approval decision in the frontend audit trail without moving live bank funds.`}
        tone={confirmFinance?.kind.startsWith('approve') ? 'lime' : 'danger'}
        confirmLabel={confirmFinance?.kind.startsWith('approve') ? 'Approve Decision' : 'Reject Request'}
        requireReason
        onConfirm={handleConfirmFinance}
      />
    </div>
  )
}
