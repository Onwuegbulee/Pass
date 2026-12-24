'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { Eye, Lock, ShieldCheck } from 'lucide-react'
import { PassLogo } from '@/components/layout/pass-logo'
import { formatNaira, formatNumber } from '@/lib/format'

interface MonitorData {
  title: string
  expiresAt: string
  event: {
    eventCode: string
    name: string
    venue?: string
    startAt?: string
    status?: string
  }
  metrics: {
    ticketsSold?: number
    ticketsAvailable?: number
    capacity?: number
    attendeeCount?: number
    checkedInCount?: number
    grossRevenueNgn?: number
  }
}

export default function MonitorTokenPage() {
  const { token } = useParams<{ token: string }>()
  const [data, setData] = useState<MonitorData | null>(null)
  const [passwordRequired, setPasswordRequired] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  async function load(pw?: string) {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/monitor/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pw ?? '' }),
      })
      const json = await res.json()
      if (res.status === 401 && json.passwordRequired) {
        setPasswordRequired(true)
        if (json.error) setError(json.error)
      } else if (!res.ok) {
        setError(json.error || 'Monitoring link unavailable.')
      } else {
        setPasswordRequired(false)
        setData(json)
      }
    } catch {
      setError('Could not load monitoring snapshot.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  return (
    <div className="min-h-dvh bg-background px-5 py-10 text-foreground">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex items-center justify-between">
          <PassLogo subtitle="Read-Only Monitor" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted-foreground">
            <Eye className="size-3.5" /> Read-only snapshot
          </span>
        </div>

        {passwordRequired ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              load(password)
            }}
            className="mx-auto max-w-md rounded-2xl border border-border bg-surface p-7 shadow-soft"
          >
            <Lock className="size-5 text-brand-ink" />
            <h1 className="mt-3 font-display text-xl font-extrabold">Password Protected Link</h1>
            <p className="mt-1 text-xs text-muted-foreground">Enter the monitoring passcode to view permitted event figures.</p>
            {error && <p className="mt-3 rounded-lg bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Passcode"
              className="mt-4 h-10 w-full rounded-lg border border-input bg-tonal px-3 text-sm outline-none focus:border-brand focus:bg-surface"
            />
            <button type="submit" className="mt-4 h-10 w-full rounded-lg bg-lime text-sm font-semibold text-on-lime">
              Unlock View
            </button>
          </form>
        ) : data ? (
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-soft sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-5">
              <div>
                <p className="font-mono text-xs text-subtle">{data.event.eventCode} · {data.title}</p>
                <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight">{data.event.name}</h1>
                {data.event.venue && <p className="mt-1 text-xs text-muted-foreground">{data.event.venue}</p>}
              </div>
              {data.event.status && (
                <span className="rounded-md bg-lime px-2.5 py-1 text-xs font-bold text-on-lime">{data.event.status}</span>
              )}
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.metrics.ticketsSold !== undefined && (
                <div className="rounded-xl border border-border bg-tonal/50 p-4">
                  <p className="text-xs text-muted-foreground">Tickets Sold</p>
                  <p className="mt-1 font-display text-2xl font-extrabold tabular">{formatNumber(data.metrics.ticketsSold)}</p>
                </div>
              )}
              {data.metrics.ticketsAvailable !== undefined && (
                <div className="rounded-xl border border-border bg-tonal/50 p-4">
                  <p className="text-xs text-muted-foreground">Available Inventory</p>
                  <p className="mt-1 font-display text-2xl font-extrabold tabular">{formatNumber(data.metrics.ticketsAvailable)}</p>
                </div>
              )}
              {data.metrics.attendeeCount !== undefined && (
                <div className="rounded-xl border border-border bg-tonal/50 p-4">
                  <p className="text-xs text-muted-foreground">Registered Attendees</p>
                  <p className="mt-1 font-display text-2xl font-extrabold tabular">{formatNumber(data.metrics.attendeeCount)}</p>
                </div>
              )}
              {data.metrics.checkedInCount !== undefined && (
                <div className="rounded-xl border border-border bg-tonal/50 p-4">
                  <p className="text-xs text-muted-foreground">Checked-in</p>
                  <p className="mt-1 font-display text-2xl font-extrabold tabular">{formatNumber(data.metrics.checkedInCount)}</p>
                </div>
              )}
              {data.metrics.grossRevenueNgn !== undefined && (
                <div className="rounded-xl border border-border bg-tonal/50 p-4">
                  <p className="text-xs text-muted-foreground">Gross Ticket Revenue</p>
                  <p className="mt-1 font-display text-2xl font-extrabold tabular">{formatNaira(data.metrics.grossRevenueNgn)}</p>
                </div>
              )}
            </div>

            <div className="mt-6 flex items-center gap-2 border-t border-border pt-4 text-[11px] text-subtle">
              <ShieldCheck className="size-3.5" />
              Restricted monitoring link · Expires {new Date(data.expiresAt).toLocaleString('en-GB', { timeZone: 'Africa/Lagos' })} WAT · No exports or internal Operations data exposed.
            </div>
          </div>
        ) : loading ? (
          <div className="h-48 animate-pulse rounded-2xl border border-border bg-surface" />
        ) : (
          <div className="rounded-2xl border border-error/30 bg-surface p-6 text-center">
            <p className="font-display text-lg font-bold text-error">Link Unavailable</p>
            <p className="mt-1 text-xs text-muted-foreground">{error}</p>
          </div>
        )}
      </div>
    </div>
  )
}
