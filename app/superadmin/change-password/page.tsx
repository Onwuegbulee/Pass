'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { KeyRound, Loader2, ShieldAlert } from 'lucide-react'
import { PassLogo } from '@/components/layout/pass-logo'

export default function SuperAdminChangePasswordPage() {
  const router = useRouter()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (newPassword.length < 10) {
      setError('New password must be at least 10 characters long.')
      return
    }
    if (newPassword === currentPassword) {
      setError('New password must be different from your initial password.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.')
      return
    }

    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/command/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'password',
          currentPassword,
          newPassword,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        if (res.status === 401) {
          router.replace('/superadmin')
          return
        }
        setError(data?.error || 'Could not update password.')
        setLoading(false)
        return
      }
      router.replace(data.redirectTo || '/superadmin/dashboard')
      router.refresh()
    } catch {
      setError('Network error while updating password.')
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-5 py-10">
      <div className="mb-6">
        <PassLogo subtitle="Command" />
      </div>
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-7 shadow-soft">
        <div className="inline-flex items-center gap-1.5 rounded-md bg-warning/15 px-2.5 py-1 text-[11px] font-semibold text-warning">
          <ShieldAlert className="size-3.5" /> First Login Security Step
        </div>
        <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight">
          Change your initial password
        </h1>
        <p className="mt-1.5 text-[13px] text-muted-foreground">
          For your security, you must replace the initial provisioned password before accessing the PASS Command dashboard.
        </p>

        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-error/30 bg-error/10 px-3.5 py-2.5 text-xs font-medium text-error">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cur-pw" className="text-xs font-medium">Current (initial) password</label>
            <input
              id="cur-pw"
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="h-10 rounded-lg border border-input bg-tonal px-3 text-sm outline-none focus:border-brand focus:bg-surface"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="next-pw" className="text-xs font-medium">New password (min 10 characters)</label>
            <input
              id="next-pw"
              type="password"
              required
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="h-10 rounded-lg border border-input bg-tonal px-3 text-sm outline-none focus:border-brand focus:bg-surface"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="conf-pw" className="text-xs font-medium">Confirm new password</label>
            <input
              id="conf-pw"
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-10 rounded-lg border border-input bg-tonal px-3 text-sm outline-none focus:border-brand focus:bg-surface"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="mt-1 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-lime text-sm font-semibold text-on-lime hover:bg-lime/85 disabled:opacity-60"
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
            Update password &amp; continue
          </button>
        </form>
      </div>
    </div>
  )
}
