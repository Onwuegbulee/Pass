'use client'

import { useState } from 'react'
import { Download, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { Panel, PanelHeader, StatusPill } from '@/components/dashboard/panel'
import { KpiGrid, OpsPageHeader, SectionTabs } from '@/components/ops/ops-primitives'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { downloadCsv } from '@/lib/export'
import { formatNaira } from '@/lib/format'
import type { CommandSettlement } from '@/lib/command-types'
import { useCommand } from './command-provider'

export function CommandFinance() {
  const { data, refresh } = useCommand()
  const [tab, setTab] = useState<'settlements' | 'orders' | 'refunds'>('settlements')
  const [confirmStl, setConfirmStl] = useState<{ stl: CommandSettlement; nextStatus: CommandSettlement['status'] } | null>(null)

  if (!data) return null

  const gross = data.ticketTypes.reduce((s, t) => s + t.sold * t.priceNgn, 0)
  const serviceFees = Math.round(gross * (data.platformSettings.businessRules.serviceFeePct / 100))
  const gatewayFees = Math.round(gross * 0.015)
  const refundsTotal = data.refunds.filter((r) => r.status === 'Processed').reduce((s, r) => s + r.amountNgn, 0)
  const netProceeds = Math.max(0, gross - serviceFees - gatewayFees - refundsTotal)
  const pendingSettlements = data.settlements.filter((s) => s.status !== 'Paid').reduce((s, x) => s + x.netPayableNgn, 0)
  const completedSettlements = data.settlements.filter((s) => s.status === 'Paid').reduce((s, x) => s + x.netPayableNgn, 0)

  const kpis = [
    { id: 'gross', label: 'Gross Ticket Sales', value: formatNaira(gross), icon: Wallet },
    { id: 'svc', label: 'PASS Service Fees', value: formatNaira(serviceFees), accent: 'lime' as const },
    { id: 'gw', label: 'Gateway Charges', value: formatNaira(gatewayFees) },
    { id: 'ref', label: 'Refunds Processed', value: formatNaira(refundsTotal), accent: 'error' as const },
    { id: 'net', label: 'Net Client Proceeds', value: formatNaira(netProceeds) },
    { id: 'pend', label: 'Pending Settlements', value: formatNaira(pendingSettlements), accent: 'warning' as const },
    { id: 'done', label: 'Completed Settlements', value: formatNaira(completedSettlements), accent: 'success' as const },
    { id: 'pay', label: 'Outstanding Payables', value: formatNaira(Math.max(0, netProceeds - completedSettlements)) },
  ]

  async function transitionSettlement(note?: string) {
    if (!confirmStl) return
    const res = await fetch('/api/command/finance', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'settlement',
        id: confirmStl.stl.id,
        status: confirmStl.nextStatus,
        externalPaymentRef: confirmStl.nextStatus === 'Paid' ? `PSK-TRF-${Date.now().toString().slice(-6)}` : undefined,
        note,
      }),
    })
    if (res.ok) {
      toast.success(`Settlement ${confirmStl.stl.reference} → ${confirmStl.nextStatus}`)
      await refresh()
    } else {
      toast.error('Settlement update failed.')
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <OpsPageHeader
        eyebrow="PASS Command · Platform Finance"
        title="Finance"
        description="Review event revenue, PASS service fees, Paystack charges, refunds, and audited settlement approvals."
        actions={
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'pass-command-settlements.csv',
                ['Reference', 'Event', 'Gross (NGN)', 'Service Fee', 'Gateway Fee', 'Refunds', 'Net Payable', 'Status'],
                data.settlements.map((s) => [s.reference, s.eventId, s.grossSalesNgn, s.serviceFeeNgn, s.gatewayFeeNgn, s.refundsNgn, s.netPayableNgn, s.status]),
              )
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime"
          >
            <Download className="size-3.5" /> Export Finance CSV
          </button>
        }
      />

      <KpiGrid items={kpis} columns={8} />

      <Panel>
        <div className="px-5 pt-2">
          <SectionTabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'settlements', label: 'Settlement Management', badge: data.settlements.length },
              { id: 'orders', label: 'Financial Transactions', badge: data.orders.length },
              { id: 'refunds', label: 'Refunds', badge: data.refunds.length },
            ]}
          />
        </div>

        {tab === 'settlements' && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead>
                <tr className="border-y border-border text-[11px] uppercase tracking-wider text-subtle">
                  <th className="px-5 py-2.5">Reference</th>
                  <th className="px-3 py-2.5">Event</th>
                  <th className="px-3 py-2.5">Period</th>
                  <th className="px-3 py-2.5 text-right">Gross</th>
                  <th className="px-3 py-2.5 text-right">Net Payable</th>
                  <th className="px-3 py-2.5">External Ref</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-5 py-2.5 text-right">Workflow</th>
                </tr>
              </thead>
              <tbody>
                {data.settlements.map((s) => {
                  const ev = data.events.find((e) => e.id === s.eventId)
                  return (
                    <tr key={s.id} className="border-b border-border last:border-0">
                      <td className="px-5 py-3 font-mono font-semibold">{s.reference}</td>
                      <td className="px-3 py-3 font-medium">{ev?.name ?? s.eventId}</td>
                      <td className="px-3 py-3 text-muted-foreground">{s.periodLabel}</td>
                      <td className="px-3 py-3 text-right tabular">{formatNaira(s.grossSalesNgn)}</td>
                      <td className="px-3 py-3 text-right font-display font-bold tabular">{formatNaira(s.netPayableNgn)}</td>
                      <td className="px-3 py-3 font-mono text-subtle">{s.externalPaymentRef ?? '—'}</td>
                      <td className="px-3 py-3">
                        <StatusPill tone={s.status === 'Paid' ? 'success' : s.status === 'On Hold' ? 'error' : 'warning'}>
                          {s.status}
                        </StatusPill>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          {(s.status === 'Review' || s.status === 'On Hold') && (
                            <button type="button" onClick={() => setConfirmStl({ stl: s, nextStatus: 'Approved' })} className="h-7 rounded-md bg-lime px-2.5 font-semibold text-on-lime">
                              Approve
                            </button>
                          )}
                          {s.status === 'Approved' && (
                            <button type="button" onClick={() => setConfirmStl({ stl: s, nextStatus: 'Paid' })} className="h-7 rounded-md bg-success px-2.5 font-semibold text-white">
                              Mark Paid
                            </button>
                          )}
                          {s.status !== 'Paid' && s.status !== 'On Hold' && (
                            <button type="button" onClick={() => setConfirmStl({ stl: s, nextStatus: 'On Hold' })} className="h-7 rounded-md border border-error/40 px-2.5 font-semibold text-error">
                              Hold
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
        )}

        {tab === 'orders' && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-xs">
              <thead>
                <tr className="border-y border-border text-[11px] uppercase tracking-wider text-subtle">
                  <th className="px-5 py-2.5">Order Ref</th>
                  <th className="px-3 py-2.5">Event</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5 text-right">Total</th>
                  <th className="px-5 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.orders.map((o) => {
                  const ev = data.events.find((e) => e.id === o.eventId)
                  return (
                    <tr key={o.id} className="border-b border-border last:border-0">
                      <td className="px-5 py-3 font-mono">{o.reference}</td>
                      <td className="px-3 py-3">{ev?.eventCode}</td>
                      <td className="px-3 py-3">{o.customerName}</td>
                      <td className="px-3 py-3 text-right font-display font-bold tabular">{formatNaira(o.totalNgn)}</td>
                      <td className="px-5 py-3"><StatusPill tone={o.status === 'Successful' ? 'success' : 'warning'}>{o.status}</StatusPill></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'refunds' && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-y border-border text-[11px] uppercase tracking-wider text-subtle">
                  <th className="px-5 py-2.5">Refund Ref</th>
                  <th className="px-3 py-2.5">Order</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                  <th className="px-5 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.refunds.map((r) => (
                  <tr key={r.id} className="border-b border-border last:border-0">
                    <td className="px-5 py-3 font-mono">{r.reference}</td>
                    <td className="px-3 py-3 font-mono text-subtle">{r.orderRef}</td>
                    <td className="px-3 py-3">{r.customerName}</td>
                    <td className="px-3 py-3 text-right font-display font-bold tabular">{formatNaira(r.amountNgn)}</td>
                    <td className="px-5 py-3"><StatusPill tone={r.status === 'Processed' ? 'success' : 'warning'}>{r.status}</StatusPill></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <ConfirmDialog
        open={!!confirmStl}
        onOpenChange={(o) => !o && setConfirmStl(null)}
        title={`Move ${confirmStl?.stl.reference ?? ''} to ${confirmStl?.nextStatus ?? ''}?`}
        description="Financial adjustments and settlement transitions are permanently recorded in the audit trail."
        tone={confirmStl?.nextStatus === 'On Hold' ? 'danger' : 'lime'}
        requireReason
        onConfirm={transitionSettlement}
      />
    </div>
  )
}
