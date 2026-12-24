'use client'

import { CreditCard, ShieldCheck } from 'lucide-react'
import { Panel, PanelHeader, StatusPill } from '@/components/dashboard/panel'
import { DetailKv, OpsPageHeader } from '@/components/ops/ops-primitives'
import { formatNaira } from '@/lib/format'
import { useCommand } from './command-provider'

export function CommandPayments() {
  const { data } = useCommand()
  if (!data) return null

  return (
    <div className="flex flex-col gap-5">
      <OpsPageHeader
        eyebrow="PASS Command · Payment Infrastructure"
        title="Payments"
        description="Monitor Paystack gateway health, webhook signature verification, transaction idempotency, and future Flutterwave readiness."
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Panel className="p-5">
          <div className="flex items-center justify-between">
            <p className="font-display text-base font-bold">Paystack (Primary Gateway)</p>
            <StatusPill tone="success" dot>Connected ({data.platformSettings.integrations.paystackMode})</StatusPill>
          </div>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <DetailKv label="Public Key Preview" value={data.platformSettings.integrations.paystackPublicKeyPreview} mono />
            <DetailKv label="Secret Key Policy" value="Server-side env only — never exposed" />
          </dl>
        </Panel>
        <Panel className="p-5">
          <div className="flex items-center justify-between">
            <p className="font-display text-base font-bold">Flutterwave (Secondary Adapter)</p>
            <StatusPill tone="neutral">Architecture Ready</StatusPill>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Payment verification, webhook signature validation, and idempotency keys are abstracted for drop-in multi-gateway failover.
          </p>
        </Panel>
      </div>

      <Panel>
        <PanelHeader icon={CreditCard} title="Gateway Transaction & Webhook Monitor" description="All transactions verified server-side with idempotency keys" />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead>
              <tr className="border-y border-border text-[11px] uppercase tracking-wider text-subtle">
                <th className="px-5 py-2.5">TXN Ref</th>
                <th className="px-3 py-2.5">Order Ref</th>
                <th className="px-3 py-2.5">Customer</th>
                <th className="px-3 py-2.5">Method</th>
                <th className="px-3 py-2.5 text-right">Amount</th>
                <th className="px-3 py-2.5">Provider Ref</th>
                <th className="px-3 py-2.5">Webhook</th>
                <th className="px-5 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.payments.map((p) => (
                <tr key={p.id} className="border-b border-border last:border-0">
                  <td className="px-5 py-3 font-mono font-semibold">{p.transactionRef}</td>
                  <td className="px-3 py-3 font-mono text-subtle">{p.orderRef}</td>
                  <td className="px-3 py-3">{p.customerName}</td>
                  <td className="px-3 py-3">{p.method}</td>
                  <td className="px-3 py-3 text-right font-display font-bold tabular">{formatNaira(p.amountNgn)}</td>
                  <td className="px-3 py-3 font-mono text-subtle">{p.providerRef}</td>
                  <td className="px-3 py-3">
                    <StatusPill tone={p.webhookStatus === 'Verified' ? 'success' : p.webhookStatus === 'Failed' ? 'error' : 'warning'}>
                      {p.webhookStatus}
                    </StatusPill>
                  </td>
                  <td className="px-5 py-3">
                    <StatusPill tone={p.status === 'Successful' ? 'success' : p.status === 'Failed' ? 'error' : 'warning'}>
                      {p.status}
                    </StatusPill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel className="p-5">
        <PanelHeader icon={ShieldCheck} title="Gateway Event & Error Logs" className="px-0 pt-0" />
        <ul className="mt-3 flex flex-col gap-2 text-xs">
          {data.gatewayLogs.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-tonal/40 px-3.5 py-2.5">
              <span><strong className="font-mono">{l.provider}</strong> — {l.message}</span>
              <StatusPill tone={l.level === 'ERROR' ? 'error' : l.level === 'WARN' ? 'warning' : 'info'}>{l.level}</StatusPill>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  )
}
