'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Building2,
  ExternalLink,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { CommandShell } from '@/components/command/command-shell'
import { useCommand } from '@/components/command/command-provider'
import {
  OrganisationCredentialsCard,
  type GeneratedOrganisationCredentials,
} from '@/components/command/organisation-credentials-card'
import { Panel, PanelHeader, StatusPill } from '@/components/dashboard/panel'
import type { Organisation } from '@/lib/command-types'

function OrganisationsContent() {
  const { data, refresh } = useCommand()
  const [search, setSearch] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [issuedCreds, setIssuedCreds] = useState<GeneratedOrganisationCredentials | null>(null)
  const [editingOrg, setEditingOrg] = useState<Organisation | null>(null)
  const [actionBusyId, setActionBusyId] = useState<string | null>(null)

  // STRICTLY 4 fields for Create Organisation
  const [name, setName] = useState('')
  const [contactName, setContactName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')

  const organisations = data?.organisations ?? []
  const accounts = data?.organisationAccounts ?? []
  const events = data?.events ?? []

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return organisations.filter((o) => {
      if (!q) return true
      const acc = accounts.find((a) => a.organisationId === o.id)
      return (
        o.name.toLowerCase().includes(q) ||
        o.orgCode.toLowerCase().includes(q) ||
        o.contactName.toLowerCase().includes(q) ||
        o.email.toLowerCase().includes(q) ||
        (acc?.username.toLowerCase().includes(q) ?? false)
      )
    })
  }, [organisations, accounts, search])

  function openCreate() {
    setName('')
    setContactName('')
    setEmail('')
    setPhone('')
    setFormError('')
    setIssuedCreds(null)
    setCreateOpen(true)
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')
    if (!name.trim() || !contactName.trim() || !email.trim() || !phone.trim()) {
      setFormError('All four fields are required.')
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/command/organisations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          contactName: contactName.trim(),
          email: email.trim(),
          phone: phone.trim(),
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setFormError(json.error || 'Could not create organisation.')
        return
      }
      setIssuedCreds(json.credentials)
      toast.success(`Organisation "${name.trim()}" created with auto-generated credentials.`)
      await refresh()
    } catch {
      setFormError('Network error while creating organisation.')
    } finally {
      setSubmitting(false)
    }
  }

  async function runAccountAction(
    orgId: string,
    action: 'regenerate_password' | 'suspend' | 'reactivate' | 'revoke_sessions',
  ) {
    setActionBusyId(orgId)
    try {
      const res = await fetch(`/api/command/organisations/${encodeURIComponent(orgId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(json.error || 'Action failed.')
        return
      }
      if (action === 'regenerate_password' && json.credentials) {
        setIssuedCreds(json.credentials)
        setCreateOpen(true)
        toast.success('Password regenerated. Previous password invalidated.')
      } else if (action === 'suspend') {
        toast.success('Organisation account suspended and active sessions revoked.')
      } else if (action === 'reactivate') {
        toast.success('Organisation account reactivated.')
      } else {
        toast.success(`Revoked ${json.revokedCount ?? 0} active session(s).`)
      }
      await refresh()
    } catch {
      toast.error('Network error while updating account.')
    } finally {
      setActionBusyId(null)
    }
  }

  async function handleEditSave(e: React.FormEvent) {
    e.preventDefault()
    if (!editingOrg) return
    setActionBusyId(editingOrg.id)
    try {
      const res = await fetch(`/api/command/organisations/${encodeURIComponent(editingOrg.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'edit',
          name: editingOrg.name,
          contactName: editingOrg.contactName,
          email: editingOrg.email,
          phone: editingOrg.phone,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(json.error || 'Failed to save changes.')
        return
      }
      toast.success('Organisation details updated.')
      setEditingOrg(null)
      await refresh()
    } catch {
      toast.error('Network error while saving organisation.')
    } finally {
      setActionBusyId(null)
    }
  }

  const activeCount = accounts.filter((a) => a.status === 'Active').length
  const suspendedCount = accounts.filter((a) => a.status === 'Suspended').length

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-ink">PASS Command</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Client Organisations
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground sm:text-sm">
            Register client organisations with 4 fields. Each organisation automatically gets one internal PASS account and dedicated dashboard where events are created.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime hover:bg-lime/85"
        >
          <Plus className="size-4" /> Create Organisation
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-subtle">Total Organisations</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-foreground tabular">{organisations.length}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-subtle">Active Accounts</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-success tabular">{activeCount}</p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-subtle">Suspended Accounts</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-warning tabular">{suspendedCount}</p>
        </div>
      </div>

      <Panel>
        <PanelHeader
          title="Organisation Directory"
          description="Each organisation owns one internal login username and manages multiple independent events inside its dashboard."
          actions={
            <div className="relative w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, ID, username…"
                className="h-8 w-full rounded-lg border border-border bg-tonal pl-8 pr-3 text-xs outline-none focus:border-brand focus:bg-surface"
              />
            </div>
          }
        />
        <div className="overflow-x-auto p-5 pt-4">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-border text-[11px] uppercase tracking-wider text-subtle">
                <th className="py-2.5 pr-4 font-semibold">Organisation</th>
                <th className="py-2.5 pr-4 font-semibold">Contact Person</th>
                <th className="py-2.5 pr-4 font-semibold">Username</th>
                <th className="py-2.5 pr-4 font-semibold">Events</th>
                <th className="py-2.5 pr-4 font-semibold">Status</th>
                <th className="py-2.5 pr-4 font-semibold">Last Login</th>
                <th className="py-2.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-muted-foreground">
                    No organisations found. Create your first client organisation to get started.
                  </td>
                </tr>
              ) : (
                filtered.map((org) => {
                  const acc = accounts.find((a) => a.organisationId === org.id)
                  const orgEvents = events.filter((e) => e.organisationId === org.id)
                  const busy = actionBusyId === org.id

                  return (
                    <tr key={org.id} className="hover:bg-tonal/40">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-tonal text-brand-ink">
                            <Building2 className="size-4" />
                          </span>
                          <div>
                            <p className="font-semibold text-foreground">{org.name}</p>
                            <p className="font-mono text-[11px] text-subtle">{org.orgCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-foreground">{org.contactName}</p>
                        <p className="text-[11px] text-muted-foreground">{org.email}</p>
                      </td>
                      <td className="py-3 pr-4 font-mono font-semibold text-foreground">
                        {acc?.username ?? '—'}
                      </td>
                      <td className="py-3 pr-4 font-semibold tabular text-foreground">
                        {orgEvents.length}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusPill
                          tone={acc?.status === 'Active' ? 'success' : acc?.status === 'Suspended' ? 'warning' : 'neutral'}
                          dot
                        >
                          {acc?.status ?? 'Pending'}
                        </StatusPill>
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground tabular">
                        {acc?.lastLoginAt ? new Date(acc.lastLoginAt).toLocaleDateString() : 'Never'}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <Link
                            href={`/org/${org.id}`}
                            className="inline-flex h-7 items-center gap-1 rounded-md bg-lime px-2.5 text-[11px] font-semibold text-on-lime hover:bg-lime/85"
                          >
                            <ExternalLink className="size-3" /> Open Dashboard
                          </Link>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => runAccountAction(org.id, 'regenerate_password')}
                            title="Regenerate Password"
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2 text-[11px] font-semibold hover:bg-tonal disabled:opacity-50"
                          >
                            {busy ? <Loader2 className="size-3 animate-spin" /> : <KeyRound className="size-3" />}
                            Reset Password
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingOrg(org)}
                            className="inline-flex h-7 items-center rounded-md border border-border bg-surface px-2 text-[11px] font-semibold hover:bg-tonal"
                          >
                            Edit
                          </button>
                          {acc?.status === 'Active' ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => runAccountAction(org.id, 'suspend')}
                              title="Suspend account"
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-warning/40 bg-warning/10 px-2 text-[11px] font-semibold text-warning hover:bg-warning/20 disabled:opacity-50"
                            >
                              <ShieldAlert className="size-3" /> Suspend
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => runAccountAction(org.id, 'reactivate')}
                              title="Reactivate account"
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-success/40 bg-success/10 px-2 text-[11px] font-semibold text-success hover:bg-success/20 disabled:opacity-50"
                            >
                              <ShieldCheck className="size-3" /> Reactivate
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => runAccountAction(org.id, 'revoke_sessions')}
                            title="Revoke active sessions"
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2 text-[11px] font-semibold text-muted-foreground hover:bg-tonal disabled:opacity-50"
                          >
                            <RefreshCw className="size-3" /> Revoke
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Create Organisation / Issued Credentials Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-tonal"
              aria-label="Close modal"
            >
              <X className="size-4" />
            </button>

            {issuedCreds ? (
              <div className="flex flex-col gap-4">
                <OrganisationCredentialsCard
                  credentials={issuedCreds}
                  onRegenerated={(next) => {
                    setIssuedCreds(next)
                    refresh()
                  }}
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="h-9 rounded-lg border border-border bg-surface px-4 text-xs font-semibold hover:bg-tonal"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="mb-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-ink">
                    New Client Organisation
                  </p>
                  <h2 className="mt-1 font-display text-xl font-extrabold text-foreground">
                    Create Organisation
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Enter only the four required client fields. PASS automatically generates the organisation account, username, strong password, and dedicated dashboard. Events are created later inside the dashboard.
                  </p>
                </div>

                <form onSubmit={handleCreateSubmit} className="flex flex-col gap-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-foreground">
                      1. Client Organisation Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Rivers Chamber of Commerce"
                      className="h-10 w-full rounded-lg border border-border bg-tonal px-3 text-sm outline-none focus:border-brand focus:bg-surface"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-foreground">
                      2. Contact Person&apos;s Name
                    </label>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="e.g. Chidi Okonkwo"
                      className="h-10 w-full rounded-lg border border-border bg-tonal px-3 text-sm outline-none focus:border-brand focus:bg-surface"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-foreground">
                      3. Client&apos;s Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. events@clientorg.ng"
                      className="h-10 w-full rounded-lg border border-border bg-tonal px-3 text-sm outline-none focus:border-brand focus:bg-surface"
                    />
                    <p className="mt-1 text-[11px] text-subtle">
                      Stored as internal contact record only — no credentials will be emailed.
                    </p>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-foreground">
                      4. Client&apos;s Phone Number
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. +234 803 000 0000"
                      className="h-10 w-full rounded-lg border border-border bg-tonal px-3 text-sm outline-none focus:border-brand focus:bg-surface"
                    />
                  </div>

                  {formError && (
                    <p className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-xs font-medium text-error">
                      {formError}
                    </p>
                  )}

                  <div className="mt-2 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setCreateOpen(false)}
                      className="h-9 rounded-lg border border-border bg-surface px-4 text-xs font-semibold hover:bg-tonal"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime hover:bg-lime/85 disabled:opacity-50"
                    >
                      {submitting && <Loader2 className="size-3.5 animate-spin" />}
                      Create Organisation & Generate Account
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* Edit Organisation Modal */}
      {editingOrg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <button
              type="button"
              onClick={() => setEditingOrg(null)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-tonal"
              aria-label="Close modal"
            >
              <X className="size-4" />
            </button>
            <h2 className="font-display text-lg font-extrabold text-foreground">Edit Organisation</h2>
            <form onSubmit={handleEditSave} className="mt-4 flex flex-col gap-3">
              <input
                type="text"
                required
                value={editingOrg.name}
                onChange={(e) => setEditingOrg({ ...editingOrg, name: e.target.value })}
                placeholder="Organisation Name"
                className="h-9 rounded-lg border border-border bg-tonal px-3 text-sm outline-none focus:border-brand focus:bg-surface"
              />
              <input
                type="text"
                required
                value={editingOrg.contactName}
                onChange={(e) => setEditingOrg({ ...editingOrg, contactName: e.target.value })}
                placeholder="Contact Person"
                className="h-9 rounded-lg border border-border bg-tonal px-3 text-sm outline-none focus:border-brand focus:bg-surface"
              />
              <input
                type="email"
                required
                value={editingOrg.email}
                onChange={(e) => setEditingOrg({ ...editingOrg, email: e.target.value })}
                placeholder="Client Email"
                className="h-9 rounded-lg border border-border bg-tonal px-3 text-sm outline-none focus:border-brand focus:bg-surface"
              />
              <input
                type="tel"
                required
                value={editingOrg.phone}
                onChange={(e) => setEditingOrg({ ...editingOrg, phone: e.target.value })}
                placeholder="Phone Number"
                className="h-9 rounded-lg border border-border bg-tonal px-3 text-sm outline-none focus:border-brand focus:bg-surface"
              />
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingOrg(null)}
                  className="h-9 rounded-lg border border-border px-4 text-xs font-semibold hover:bg-tonal"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusyId === editingOrg.id}
                  className="h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime hover:bg-lime/85 disabled:opacity-50"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default function SuperAdminOrganisationsPage() {
  return (
    <CommandShell title="Organisations">
      <OrganisationsContent />
    </CommandShell>
  )
}
