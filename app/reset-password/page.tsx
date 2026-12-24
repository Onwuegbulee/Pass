'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { PassLogo } from '@/components/layout/pass-logo'

function ResetForm() {
  const params = useSearchParams()
  const token = params.get('token') ?? ''

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 10) {
      setError('Password must be at least 10 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      })
      const data = await res.json()
      if (!res.ok) setError(data?.error || 'Could not reset password.')
      else setDone(true)
    } catch {
      setError('Network error.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-7 shadow-soft">
      <h1 className="font-display text-2xl font-extrabold tracking-tight">Set a new password</h1>
      <p className="mt-1.5 text-[13px] text-muted-foreground">
        Choose a strong password (minimum 10 characters). Existing sessions will be revoked.
      </p>

      {done ? (
        <div className="mt-5 flex flex-col gap-4 rounded-xl border border-success/30 bg-success/10 p-4 text-xs text-success">
          <p className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="size-4" /> Password reset successfully.
          </p>
          <Link href="/login" className="inline-flex h-9 w-fit items-center rounded-lg bg-lime px-4 font-semibold text-on-lime">
            Return to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
          {!token && (
            <p className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
              No reset token found in URL. Request a fresh link from Forgot Password.
            </p>
          )}
          {error && (
            <p className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-xs text-error">
              {error}
            </p>
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-pw" className="text-xs font-medium">New password</label>
            <input
              id="new-pw"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-10 rounded-lg border border-input bg-tonal px-3 text-sm outline-none focus:border-brand focus:bg-surface"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="confirm-pw" className="text-xs font-medium">Confirm password</label>
            <input
              id="confirm-pw"
              type="password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="h-10 rounded-lg border border-input bg-tonal px-3 text-sm outline-none focus:border-brand focus:bg-surface"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !token}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-lime text-sm font-semibold text-on-lime hover:bg-lime/85 disabled:opacity-50"
          >
            {loading && <Loader2 className="size-4 animate-spin" />}
            Update password
          </button>
        </form>
      )}
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-5 py-10">
      <div className="mb-6">
        <PassLogo subtitle="Command" />
      </div>
      <Suspense fallback={<div className="h-64 w-full max-w-md animate-pulse rounded-2xl bg-tonal" />}>
        <ResetForm />
      </Suspense>
    </div>
  )
}
