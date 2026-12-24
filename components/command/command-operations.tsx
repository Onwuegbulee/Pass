'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ExternalLink, Eye, Link2, ServerCog, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Panel, PanelHeader, StatusPill } from '@/components/dashboard/panel'
import { FormField, KpiGrid, OpsPageHeader, fieldInputClass } from '@/components/ops/ops-primitives'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatNumber } from '@/lib/format'
import { useCommand } from './command-provider'

export function CommandOperations() {
  const { data, refresh } = useCommand()
  const [linkModalEventId, setLinkModalEventId] = useState<string | null>(null)
  const [title, setTitle] = useState('Executive Read-Only Monitor')
  const [expiresDays, setExpiresDays] = useState(7)
  const [password, setPassword] = useState('')
  const [visibility, setVisibility] = useState({
    eventDetails: true,
    ticketSales: true,
    ticketAvailability: true,
    eventStatus: true,
    attendeeStats: true,
    checkInStats: true,
    revenue: false,
  })
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null)

  if (!data) return null

  const kpis = [
    { id: 'total', label: 'Total Workspaces', value: formatNumber(data.eventWorkspaces.length), icon: ServerCog },
    { id: 'active', label: 'Active Workspaces', value: formatNumber(data.eventWorkspaces.filter((w) => w.status === 'Active').length), accent: 'success' as const },
    { id: 'setup', label: 'In Setup', value: formatNumber(data.eventWorkspaces.filter((w) => w.status === 'Setup').length), accent: 'warning' as const },
    { id: 'live', label: 'Live Event Workspaces', value: formatNumber(data.eventWorkspaces.filter((w) => w.status === 'Live').length), accent: 'lime' as const },
    { id: 'susp', label: 'Suspended', value: formatNumber(data.eventWorkspaces.filter((w) => w.status === 'Suspended').length), accent: 'error' as const },
  ]

  async function generateLink(e: React.FormEvent) {
    e.preventDefault()
    if (!linkModalEventId) return
    const res = await fetch('/api/command/monitoring-links', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventId: linkModalEventId, title, expiresDays, password, visibility }),
    })
    const json = await res.json()
    if (res.ok) {
      setGeneratedUrl(json.monitoringUrl)
      toast.success('Restricted monitoring link generated')
      await refresh()
    } else {
      toast.error(json.error || 'Could not generate link')
    }
  }

  async function revokeLink(id: string) {
    const res = await fetch(`/api/command/monitoring-links?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
    if (res.ok) {
      toast.success('Monitoring link revoked')
      await refresh()
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <OpsPageHeader
        eyebrow="PASS Command · Workspace Oversight"
        title="Operations Management"
        description="Monitor isolated PASS Operations workspaces, enter administratively (audited), and issue restricted read-only monitoring links."
      />

      <KpiGrid items={kpis} columns={5} />

      <Panel>
        <PanelHeader icon={ServerCog} title="Event Workspaces Directory" description="One strictly isolated workspace per event" />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-[13px]">
            <thead>
              <tr className="border-y border-border text-[11px] uppercase tracking-wider text-subtle">
                <th className="px-5 py-2.5 font-medium">Event &amp; ID</th>
                <th className="px-3 py-2.5 font-medium">Event Account</th>
                <th className="px-3 py-2.5 font-medium">Designated Contact</th>
                <th className="px-3 py-2.5 font-medium">Workspace Status</th>
                <th className="px-3 py-2.5 font-medium">Setup Progress</th>
                <th className="px-3 py-2.5 font-medium">Event Date</th>
                <th className="px-5 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.eventWorkspaces.map((ws) => {
                const ev = data.events.find((e) => e.id === ws.eventId)
                const acc = data.eventAccounts.find((a) => a.id === ws.accountId)
                return (
                  <tr key={ws.id} className="border-b border-border last:border-0 hover:bg-tonal">
                    <td className="px-5 py-3">
                      <span className="block font-medium">{ev?.name}</span>
                      <span className="font-mono text-[11px] text-subtle">{ev?.eventCode}</span>
                    </td>
                    <td className="px-3 py-3 font-mono text-xs">{acc?.accountCode}</td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">{acc?.designatedContactName}</td>
                    <td className="px-3 py-3">
                      <StatusPill tone={ws.status === 'Live' ? 'lime' : ws.status === 'Active' ? 'success' : ws.status === 'Suspended' ? 'error' : 'neutral'}>
                        {ws.status}
                      </StatusPill>
                    </td>
                    <td className="px-3 py-3 tabular font-semibold">{ws.ticketingProgressPct}%</td>
                    <td className="px-3 py-3 text-xs text-muted-foreground tabular">{ev?.startAt.slice(0, 10)}</td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setGeneratedUrl(null)
                            setLinkModalEventId(ws.eventId)
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-semibold hover:bg-tonal"
                        >
                          <Link2 className="size-3.5" /> Monitor Link
                        </button>
                        <Link
                          href={`/workspace/${ws.eventId}`}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-lime px-3 text-xs font-semibold text-on-lime hover:bg-lime/85"
                        >
                          Open <ExternalLink className="size-3" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Active Restricted Monitoring Links */}
      <Panel>
        <PanelHeader icon={Eye} title="Restricted Read-Only Monitoring Links" description="No editing, no exports, no payment credentials, no internal notes" />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead>
              <tr className="border-y border-border text-[11px] uppercase tracking-wider text-subtle">
                <th className="px-5 py-2.5">Title</th>
                <th className="px-3 py-2.5">Event</th>
                <th className="px-3 py-2.5">Protected</th>
                <th className="px-3 py-2.5">Views</th>
                <th className="px-3 py-2.5">Expires</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-5 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {data.monitoringTokens.map((m) => {
                const ev = data.events.find((e) => e.id === m.eventId)
                return (
                  <tr key={m.id} className="border-b border-border last:border-0">
                    <td className="px-5 py-3 font-medium">
                      {m.title}
                      {m.devPreviewUrl && (
                        <Link href={m.devPreviewUrl} className="ml-2 font-mono text-[11px] text-brand-ink underline">
                          Open →
                        </Link>
                      )}
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">{ev?.eventCode}</td>
                    <td className="px-3 py-3">{m.passwordProtected ? 'Password' : 'Token only'}</td>
                    <td className="px-3 py-3 tabular">{m.viewCount}</td>
                    <td className="px-3 py-3 tabular">{m.expiresAt.slice(0, 10)}</td>
                    <td className="px-3 py-3"><StatusPill tone={m.revokedAt ? 'error' : 'success'}>{m.revokedAt ? 'Revoked' : 'Active'}</StatusPill></td>
                    <td className="px-5 py-3 text-right">
                      {!m.revokedAt && (
                        <button type="button" onClick={() => revokeLink(m.id)} className="inline-flex items-center gap-1 text-error hover:underline">
                          <Trash2 className="size-3.5" /> Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
              {data.monitoringTokens.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-muted-foreground">No monitoring links generated yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <Dialog open={!!linkModalEventId} onOpenChange={(o) => !o && setLinkModalEventId(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Generate Read-Only Monitoring Link</DialogTitle>
            <DialogDescription>Choose strictly which metrics this external snapshot exposes.</DialogDescription>
          </DialogHeader>
          <form onSubmit={generateLink}>
            <DialogBody className="flex flex-col gap-3.5">
              {generatedUrl ? (
                <div className="rounded-xl border border-brand/40 bg-lime/15 p-4 text-xs">
                  <p className="font-semibold">Monitoring Link Ready (single secret token)</p>
                  <Link href={generatedUrl} className="mt-1 block break-all font-mono text-brand-ink underline">
                    {generatedUrl}
                  </Link>
                </div>
              ) : (
                <>
                  <FormField label="Link title" required>
                    <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={fieldInputClass} />
                  </FormField>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField label="Expires in (days)">
                      <input type="number" min={1} max={90} value={expiresDays} onChange={(e) => setExpiresDays(Number(e.target.value))} className={fieldInputClass} />
                    </FormField>
                    <FormField label="Optional password">
                      <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Leave blank for token-only" className={fieldInputClass} />
                    </FormField>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 text-xs">
                    {(Object.keys(visibility) as (keyof typeof visibility)[]).map((key) => (
                      <label key={key} className="flex items-center gap-2 rounded-lg border border-border bg-tonal/40 px-3 py-2">
                        <input
                          type="checkbox"
                          checked={visibility[key]}
                          onChange={(e) => setVisibility({ ...visibility, [key]: e.target.checked })}
                          className="size-4 accent-[#4D6300]"
                        />
                        {key === 'revenue' ? 'Revenue (sensitive)' : key.replace(/([A-Z])/g, ' $1')}
                      </label>
                    ))}
                  </div>
                </>
              )}
            </DialogBody>
            <DialogFooter>
              <button type="button" onClick={() => setLinkModalEventId(null)} className="h-9 rounded-lg border border-border px-3.5 text-xs font-medium">
                {generatedUrl ? 'Close' : 'Cancel'}
              </button>
              {!generatedUrl && (
                <button type="submit" className="h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">
                  Generate Link
                </button>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
