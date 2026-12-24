'use client'

import { Activity, RefreshCw } from 'lucide-react'
import { Panel, PanelHeader, StatusPill } from '@/components/dashboard/panel'
import { OpsPageHeader } from '@/components/ops/ops-primitives'
import { useCommand } from './command-provider'

export function CommandMonitoring() {
  const { data, refresh } = useCommand()
  if (!data) return null

  return (
    <div className="flex flex-col gap-5">
      <OpsPageHeader
        eyebrow="PASS Command · Infrastructure Health"
        title="System Monitoring"
        description="Operational status of backend API, database store, payment gateway, email/SMS providers, storage, and background jobs."
        actions={
          <button
            type="button"
            onClick={refresh}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
          >
            <RefreshCw className="size-3.5" /> Check Health
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.systemHealth.map((svc) => (
          <Panel key={svc.id} className="p-5">
            <div className="flex items-start justify-between gap-2">
              <p className="font-display text-sm font-bold">{svc.name}</p>
              <StatusPill tone={svc.status === 'Operational' ? 'success' : svc.status === 'Degraded' ? 'warning' : 'error'} dot>
                {svc.status}
              </StatusPill>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{svc.detail}</p>
            <p className="mt-3 font-mono text-[11px] text-subtle">
              Latency: {svc.latencyMs > 0 ? `${svc.latencyMs}ms` : 'N/A'}
            </p>
          </Panel>
        ))}
      </div>

      <Panel className="p-5">
        <PanelHeader icon={Activity} title="Recent Auth Failures & Gateway Warnings" className="px-0 pt-0" />
        <ul className="mt-3 flex flex-col gap-2 text-xs">
          {data.auditLogs
            .filter((l) => l.outcome !== 'Success')
            .slice(0, 6)
            .map((l) => (
              <li key={l.id} className="flex flex-wrap justify-between gap-2 rounded-lg border border-error/25 bg-error/5 px-3.5 py-2.5">
                <span><strong>{l.action}</strong> — {l.actor}</span>
                <StatusPill tone="error">{l.outcome}</StatusPill>
              </li>
            ))}
          {data.gatewayLogs.map((g) => (
            <li key={g.id} className="flex flex-wrap justify-between gap-2 rounded-lg border border-border bg-tonal/40 px-3.5 py-2.5">
              <span><strong>{g.provider}</strong> — {g.message}</span>
              <StatusPill tone={g.level === 'ERROR' ? 'error' : g.level === 'WARN' ? 'warning' : 'info'}>{g.level}</StatusPill>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  )
}
