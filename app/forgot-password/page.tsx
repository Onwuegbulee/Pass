'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react'
import { PassLogo } from '@/components/layout/pass-logo'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [devResetUrl, setDevResetUrl] = useState<string | undefined>()

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data?.error || 'Request failed.')
      } else {
        setMessage(data.message)
        setDevResetUrl(data.devResetUrl)
      }
    } catch {
      setError('Network error.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-5 py-10">
      <div className="mb-6">
        <PassLogo subtitle="Command" />
      </div>
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-7 shadow-soft">
        <h1 className="font-display text-2xl font-extrabold tracking-tight">Reset your password</h1>
        <p className="mt-1.5 text-[13px] text-muted-foreground">
          Enter your Super Admin email or Event Account contact email to generate a single-use reset link.
        </p>

        {message ? (
          <div className="mt-5 flex flex-col gap-3 rounded-xl border border-success/30 bg-success/10 p-4 text-xs text-success">
            <p className="flex items-start gap-2 font-medium">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              {message}
            </p>
            {devResetUrl && (
              <Link href={devResetUrl} className="font-semibold underline">
                Open development reset link →
              </Link>
            )}
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
            {error && (
              <p className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-xs text-error">
                {error}
              </p>
            )}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="text-xs font-medium">Email address</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                className="h-10 w-full rounded-lg border border-input bg-tonal px-3 text-sm outline-none focus:border-brand focus:bg-surface"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-lime text-sm font-semibold text-on-lime hover:bg-lime/85 disabled:opacity-60"
            >
              {loading && <Loader2 className="size-4 animate-spin" />}
              Send reset link
            </button>
          </form>
        )}

        <Link
          href="/login"
          className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> Back to sign in
        </Link>
      </div>
    </div>
  )
}
