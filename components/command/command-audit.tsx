'use client'

import { useMemo, useState } from 'react'
import { Download, Lock, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Panel, PanelHeader, StatusPill } from '@/components/dashboard/panel'
import { FilterSelect, OpsPageHeader, SearchField } from '@/components/ops/ops-primitives'
import { downloadCsv } from '@/lib/export'
import { useCommand } from './command-provider'

export function CommandAudit() {
  const { data } = useCommand()
  const [query, setQuery] = useState('')
  const [outcome, setOutcome] = useState('All')

  const filtered = useMemo(() => {
    if (!data) return []
    const q = query.trim().toLowerCase()
    return data.auditLogs.filter((l) => {
      if (outcome !== 'All' && l.outcome !== outcome) return false
      if (!q) return true
      return (
        l.reference.toLowerCase().includes(q) ||
        l.actor.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.resource.toLowerCase().includes(q)
      )
    })
  }, [data, query, outcome])

  if (!data) return null

  return (
    <div className="flex flex-col gap-5">
      <OpsPageHeader
        eyebrow="PASS Command · Security Governance"
        title="Audit & Security"
        description="Immutable audit trail covering authentication, event provisioning, workspace overrides, settlements, and monitoring links."
        actions={
          <button
            type="button"
            onClick={() => {
              downloadCsv(
                'pass-command-audit.csv',
                ['Reference', 'Timestamp', 'Actor', 'Type', 'Action', 'Resource', 'Outcome', 'IP'],
                filtered.map((l) => [l.reference, l.timestamp, l.actor, l.actorType, l.action, l.resource, l.outcome, l.ip]),
              )
              toast.success('Exported immutable audit log CSV')
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
          >
            <Download className="size-3.5" /> Export Audit Log
          </button>
        }
      />

      <Panel>
        <PanelHeader
          icon={ShieldCheck}
          title="Immutable Audit Trail"
          description="Read-only — records cannot be modified or deleted through PASS Command"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] text-subtle">
                <Lock className="size-3" /> Append-only
              </span>
              <SearchField value={query} onChange={setQuery} placeholder="Search ref, actor, action…" className="w-56" />
              <FilterSelect
                label="Outcome"
                value={outcome}
                onChange={setOutcome}
                options={[
                  { value: 'All', label: 'All outcomes' },
                  { value: 'Success', label: 'Success' },
                  { value: 'Failed', label: 'Failed' },
                  { value: 'Blocked', label: 'Blocked' },
                ]}
              />
            </div>
          }
        />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-xs">
            <thead>
              <tr className="border-y border-border text-[11px] uppercase tracking-wider text-subtle">
                <th className="px-5 py-2.5">Ref</th>
                <th className="px-3 py-2.5">Timestamp (WAT)</th>
                <th className="px-3 py-2.5">Actor</th>
                <th className="px-3 py-2.5">Action</th>
                <th className="px-3 py-2.5">Resource</th>
                <th className="px-3 py-2.5">IP</th>
                <th className="px-5 py-2.5">Outcome</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id} className="border-b border-border last:border-0">
                  <td className="px-5 py-3 font-mono font-semibold">{l.reference}</td>
                  <td className="px-3 py-3 whitespace-nowrap text-muted-foreground">
                    {new Date(l.timestamp).toLocaleString('en-GB', { timeZone: 'Africa/Lagos' })}
                  </td>
                  <td className="px-3 py-3">
                    <span className="font-medium">{l.actor}</span>
                    <span className="ml-1.5 text-[10px] text-subtle">({l.actorType})</span>
                  </td>
                  <td className="px-3 py-3">{l.action}</td>
                  <td className="px-3 py-3 font-mono text-subtle">{l.resource}</td>
                  <td className="px-3 py-3 font-mono text-subtle">{l.ip}</td>
                  <td className="px-5 py-3">
                    <StatusPill tone={l.outcome === 'Success' ? 'success' : l.outcome === 'Blocked' ? 'warning' : 'error'}>
                      {l.outcome}
                    </StatusPill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}
