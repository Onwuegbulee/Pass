'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, Copy, ExternalLink, Eye, EyeOff, KeyRound, Loader2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { StatusPill } from '@/components/dashboard/panel'

export interface GeneratedOrganisationCredentials {
  organisationId: string
  organisationName: string
  orgCode: string
  contactName: string
  email: string
  phone: string
  accountId: string
  accountCode: string
  username: string
  temporaryPassword: string
  status: string
  loginUrl: string
  dashboardUrl: string
}

export function OrganisationCredentialsCard({
  credentials,
  onRegenerated,
}: {
  credentials: GeneratedOrganisationCredentials
  onRegenerated?: (next: GeneratedOrganisationCredentials) => void
}) {
  const [showPassword, setShowPassword] = useState(false)
  const [copiedKey, setCopiedKey] = useState<'username' | 'password' | 'all' | null>(null)
  const [regenerating, setRegenerating] = useState(false)

  function copyText(value: string, key: 'username' | 'password' | 'all', label: string) {
    navigator.clipboard?.writeText(value)
    setCopiedKey(key)
    toast.success(`${label} copied to clipboard`)
    window.setTimeout(() => setCopiedKey(null), 1800)
  }

  function copyAll() {
    const fullUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${credentials.loginUrl}`
        : credentials.loginUrl
    const text = [
      `PASS — Organisation Account Credentials (INTERNAL STAFF USE ONLY)`,
      `Organisation: ${credentials.organisationName} (${credentials.orgCode})`,
      `Contact Person: ${credentials.contactName}`,
      `Client Email (no email sent): ${credentials.email}`,
      `Phone: ${credentials.phone}`,
      `Account Status: ${credentials.status}`,
      `Login URL: ${fullUrl}`,
      `Username: ${credentials.username}`,
      `Temporary Password: ${credentials.temporaryPassword}`,
    ].join('\n')
    copyText(text, 'all', 'All credentials')
  }

  async function regenerate() {
    setRegenerating(true)
    try {
      const res = await fetch(`/api/command/organisations/${encodeURIComponent(credentials.organisationId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'regenerate_password' }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.credentials) {
        toast.error(json.error || 'Could not regenerate password.')
        return
      }
      setShowPassword(true)
      toast.success('New password generated. Previous password invalidated & sessions revoked.')
      onRegenerated?.(json.credentials)
    } catch {
      toast.error('Network error while regenerating password.')
    } finally {
      setRegenerating(false)
    }
  }

  return (
    <div className="rounded-2xl border border-brand/40 bg-lime/10 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3.5">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-lime text-on-lime">
            <KeyRound className="size-4" />
          </span>
          <div>
            <p className="font-display text-sm font-extrabold text-foreground">
              Organisation Account Credentials
            </p>
            <p className="text-[11px] text-muted-foreground">
              Internal PASS staff use only. No email was sent to the client.
            </p>
          </div>
        </div>
        <StatusPill tone={credentials.status === 'Active' ? 'success' : 'warning'} dot>
          {credentials.status}
        </StatusPill>
      </div>

      <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface px-3.5 py-2.5">
          <dt className="text-[11px] text-subtle">Organisation Name</dt>
          <dd className="mt-0.5 font-semibold text-foreground">{credentials.organisationName}</dd>
        </div>
        <div className="rounded-xl border border-border bg-surface px-3.5 py-2.5">
          <dt className="text-[11px] text-subtle">Organisation ID</dt>
          <dd className="mt-0.5 font-mono font-semibold text-foreground">{credentials.orgCode}</dd>
        </div>
        <div className="rounded-xl border border-border bg-surface px-3.5 py-2.5">
          <dt className="text-[11px] text-subtle">Contact Person</dt>
          <dd className="mt-0.5 font-semibold text-foreground">{credentials.contactName}</dd>
        </div>
        <div className="rounded-xl border border-border bg-surface px-3.5 py-2.5">
          <dt className="text-[11px] text-subtle">Phone Number</dt>
          <dd className="mt-0.5 font-mono text-foreground">{credentials.phone}</dd>
        </div>
        <div className="rounded-xl border border-border bg-surface px-3.5 py-2.5 sm:col-span-2">
          <dt className="text-[11px] text-subtle">Client Email (record only — no login, no email sent)</dt>
          <dd className="mt-0.5 font-mono text-muted-foreground">{credentials.email}</dd>
        </div>
        <div className="rounded-xl border border-border bg-surface px-3.5 py-2.5 sm:col-span-2">
          <dt className="text-[11px] text-subtle">Generated Username</dt>
          <dd className="mt-0.5 flex items-center justify-between gap-2">
            <span className="break-all font-mono text-sm font-bold text-foreground">{credentials.username}</span>
            <button
              type="button"
              onClick={() => copyText(credentials.username, 'username', 'Username')}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-border bg-tonal px-2 text-[11px] font-semibold hover:bg-elevated"
            >
              {copiedKey === 'username' ? <Check className="size-3 text-success" /> : <Copy className="size-3" />}
              Copy
            </button>
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-surface px-3.5 py-2.5 sm:col-span-2">
          <dt className="text-[11px] text-subtle">Generated Password (one-time display)</dt>
          <dd className="mt-0.5 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-sm font-bold text-foreground">
              {showPassword ? credentials.temporaryPassword : '••••••••••••••••'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-tonal px-2 text-[11px] font-semibold hover:bg-elevated"
              >
                {showPassword ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
                {showPassword ? 'Hide' : 'Show'}
              </button>
              <button
                type="button"
                onClick={() => copyText(credentials.temporaryPassword, 'password', 'Password')}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-tonal px-2 text-[11px] font-semibold hover:bg-elevated"
              >
                {copiedKey === 'password' ? <Check className="size-3 text-success" /> : <Copy className="size-3" />}
                Copy
              </button>
            </div>
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-surface px-3.5 py-2.5 sm:col-span-2">
          <dt className="text-[11px] text-subtle">Operations Login URL</dt>
          <dd className="mt-0.5 flex items-center justify-between gap-2">
            <span className="font-mono font-semibold text-brand-ink">{credentials.loginUrl}</span>
            <Link
              href={credentials.dashboardUrl}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-tonal px-2 text-[11px] font-semibold text-foreground hover:bg-elevated"
            >
              <ExternalLink className="size-3" /> Open Dashboard
            </Link>
          </dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={regenerate}
          disabled={regenerating}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal disabled:opacity-50"
        >
          {regenerating ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
          Regenerate Password
        </button>
        <button
          type="button"
          onClick={copyAll}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime hover:bg-lime/85"
        >
          {copiedKey === 'all' ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          Copy All Credentials
        </button>
      </div>
    </div>
  )
}
