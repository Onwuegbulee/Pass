'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ExternalLink, KeyRound, MoreHorizontal, RefreshCw, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { Panel, PanelHeader, StatusPill } from '@/components/dashboard/panel'
import { DetailKv, FilterSelect, KpiGrid, OpsPageHeader, SearchField } from '@/components/ops/ops-primitives'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { formatNumber } from '@/lib/format'
import { useCommand, type SanitizedEventAccount } from './command-provider'
import { EventCredentialsCard, type GeneratedEventCredentials } from './event-credentials-card'

export function CommandEventAccounts({ initialAccountId }: { initialAccountId?: string } = {}) {
  const { data, refresh } = useCommand()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [selected, setSelected] = useState<SanitizedEventAccount | null>(null)
  const [generatedCreds, setGeneratedCreds] = useState<GeneratedEventCredentials | null>(null)

  useEffect(() => {
    if (initialAccountId && data && !selected) {
      const match = data.eventAccounts.find(
        (a) => a.id === initialAccountId || a.accountCode === initialAccountId,
      )
      if (match) setSelected(match)
    }
  }, [initialAccountId, data, selected])

  const filtered = useMemo(() => {
    if (!data) return []
    const q = query.trim().toLowerCase()
    return data.eventAccounts.filter((acc) => {
      const ev = data.events.find((e) => e.id === acc.eventId)
      if (statusFilter !== 'All' && acc.status !== statusFilter) return false
      if (!q) return true
      return (
        acc.accountCode.toLowerCase().includes(q) ||
        acc.loginIdentifier.toLowerCase().includes(q) ||
        acc.designatedContactName.toLowerCase().includes(q) ||
        (ev?.name ?? '').toLowerCase().includes(q) ||
        (ev?.eventCode ?? '').toLowerCase().includes(q)
      )
    })
  }, [data, query, statusFilter])

  if (!data) return null

  const kpis = [
    { id: 'total', label: 'Total Event Accounts', value: formatNumber(data.eventAccounts.length), icon: KeyRound },
    { id: 'active', label: 'Active', value: formatNumber(data.eventAccounts.filter((a) => a.status === 'Active').length), accent: 'success' as const },
    { id: 'susp', label: 'Suspended', value: formatNumber(data.eventAccounts.filter((a) => a.status === 'Suspended').length), accent: 'warning' as const },
    { id: 'disabled', label: 'Disabled', value: formatNumber(data.eventAccounts.filter((a) => a.status === 'Disabled').length), accent: 'error' as const },
  ]

  async function runAction(accountId: string, action: string) {
    const res = await fetch(`/api/command/event-accounts/${accountId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    const json = await res.json()
    if (res.ok) {
      toast.success(json.message)
      if (json.credentials) {
        setGeneratedCreds(json.credentials)
        setSelected(json.account)
      } else if (selected && selected.id === accountId) {
        setSelected(json.account)
      }
      await refresh()
    } else {
      toast.error(json.error || 'Action failed.')
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <OpsPageHeader
        eyebrow="PASS Command · Event-Owned Identity"
        title="Event Accounts"
        description="Each account belongs strictly to one event. Accounts are created automatically with each new event. Previously hashed passwords cannot be retrieved — use Regenerate Password to issue a replacement."
      />

      <KpiGrid items={kpis} columns={4} />

      <Panel>
        <PanelHeader
          icon={KeyRound}
          title="Event Account Directory"
          description="Isolated event credentials scoped strictly to their assigned Operations workspace"
          actions={
            <div className="flex flex-wrap gap-2">
              <SearchField value={query} onChange={setQuery} placeholder="Event, ID, username, contact…" className="w-60" />
              <FilterSelect
                label="Account status"
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: 'All', label: 'All statuses' },
                  { value: 'Active', label: 'Active' },
                  { value: 'Suspended', label: 'Suspended' },
                  { value: 'Disabled', label: 'Disabled' },
                ]}
              />
            </div>
          }
        />

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[1060px] text-left text-[13px]">
            <thead>
              <tr className="border-y border-border text-[11px] uppercase tracking-wider text-subtle">
                <th className="px-5 py-2.5 font-medium">Event &amp; Event ID</th>
                <th className="px-3 py-2.5 font-medium">Account ID</th>
                <th className="px-3 py-2.5 font-medium">Username</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Workspace</th>
                <th className="px-3 py-2.5 font-medium">Created</th>
                <th className="px-3 py-2.5 font-medium">Last Login</th>
                <th className="px-5 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((acc) => {
                const ev = data.events.find((e) => e.id === acc.eventId)
                const ws = data.eventWorkspaces.find((w) => w.eventId === acc.eventId)
                return (
                  <tr key={acc.id} className="border-b border-border last:border-0 hover:bg-tonal">
                    <td className="px-5 py-3">
                      <span className="block font-medium">{ev?.name ?? 'Event'}</span>
                      <span className="font-mono text-[11px] text-subtle">{ev?.eventCode}</span>
                    </td>
                    <td className="px-3 py-3 font-mono text-xs">{acc.accountCode}</td>
                    <td className="px-3 py-3 font-mono text-xs text-muted-foreground">{acc.loginIdentifier}</td>
                    <td className="px-3 py-3">
                      <StatusPill
                        tone={acc.status === 'Active' ? 'success' : acc.status === 'Suspended' ? 'warning' : 'error'}
                        dot
                      >
                        {acc.status}
                      </StatusPill>
                    </td>
                    <td className="px-3 py-3"><StatusPill tone="neutral">{ws?.status ?? 'Setup'}</StatusPill></td>
                    <td className="px-3 py-3 text-xs text-muted-foreground tabular">{acc.createdAt.slice(0, 10)}</td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">
                      {acc.lastLoginAt
                        ? new Date(acc.lastLoginAt).toLocaleString('en-GB', {
                            timeZone: 'Africa/Lagos',
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Never'}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-surface hover:bg-tonal">
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56">
                          <DropdownMenuItem
                            onClick={() => {
                              setGeneratedCreds(null)
                              setSelected(acc)
                            }}
                          >
                            View account &amp; activity
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => runAction(acc.id, 'regenerate_password')}>
                            <RefreshCw /> Regenerate password
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => runAction(acc.id, 'revoke_sessions')}>
                            <ShieldAlert /> Revoke active sessions
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {acc.status !== 'Active' ? (
                            <DropdownMenuItem onClick={() => runAction(acc.id, 'activate')}>
                              Reactivate account
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem variant="destructive" onClick={() => runAction(acc.id, 'suspend')}>
                              Suspend account
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <Dialog
        open={!!selected}
        onOpenChange={(o) => {
          if (!o) {
            setSelected(null)
            setGeneratedCreds(null)
          }
        }}
      >
        <DialogContent variant="drawer">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.accountCode}</DialogTitle>
                <DialogDescription>{selected.loginIdentifier}</DialogDescription>
              </DialogHeader>
              <DialogBody className="flex flex-col gap-4">
                {generatedCreds && generatedCreds.accountId === selected.id && (
                  <EventCredentialsCard
                    credentials={generatedCreds}
                    onRegenerated={setGeneratedCreds}
                  />
                )}
                <dl className="grid gap-3 sm:grid-cols-2">
                  <DetailKv label="Status" value={selected.status} />
                  <DetailKv label="Failed Login Attempts" value={selected.failedLoginAttempts} />
                  <DetailKv label="Designated Contact" value={selected.designatedContactName} />
                  <DetailKv label="Contact Email" value={selected.designatedContactEmail} />
                  <DetailKv label="Created" value={selected.createdAt.slice(0, 10)} />
                  <DetailKv label="Last Login" value={selected.lastLoginAt ? selected.lastLoginAt.slice(0, 16).replace('T', ' ') : 'Never'} />
                </dl>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => runAction(selected.id, 'regenerate_password')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime hover:bg-lime/85"
                  >
                    <RefreshCw className="size-3.5" /> Regenerate Password
                  </button>
                  <button
                    type="button"
                    onClick={() => runAction(selected.id, 'revoke_sessions')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
                  >
                    Revoke Sessions
                  </button>
                </div>

                <p className="text-[11px] text-subtle">
                  Passwords are stored strictly as salted scrypt hashes and cannot be displayed later. Regenerating creates a new password, invalidates the old password, and revokes active sessions.
                </p>

                <div>
                  <p className="mb-2 font-display text-sm font-bold">Account Login Activity</p>
                  <ul className="flex flex-col gap-2 text-xs">
                    {selected.loginHistory.length === 0 ? (
                      <li className="text-muted-foreground">No login events recorded yet.</li>
                    ) : (
                      selected.loginHistory.map((h, i) => (
                        <li key={i} className="flex justify-between rounded-lg border border-border bg-tonal/40 px-3 py-2">
                          <span>{h.ip} · {h.userAgent}</span>
                          <StatusPill tone={h.outcome === 'Success' ? 'success' : 'error'}>{h.outcome}</StatusPill>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              </DialogBody>
              <DialogFooter>
                <Link
                  href={`/workspace/${selected.eventId}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime"
                >
                  Open Associated Workspace <ExternalLink className="size-3.5" />
                </Link>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
