'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react'
import { PassLogo } from '@/components/layout/pass-logo'

export default function SuperAdminForgotPasswordPage() {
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
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F6F4EE] px-5 py-10 text-[#14171C] dark:bg-[#14171C] dark:text-[#F6F4EE]">
      <div className="mb-6">
        <PassLogo subtitle="Command" />
      </div>
      <div className="w-full max-w-md rounded-2xl border border-[#DEDCD5] bg-white p-7 shadow-soft dark:border-[#3A404A] dark:bg-[#1A1E24]">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#4D6300] dark:text-[#C8F53C]">
          Platform Administration
        </p>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight">
          Recover Super Admin access
        </h1>
        <p className="mt-1.5 text-[13px] text-[#5A606B] dark:text-[#8A8F98]">
          Enter your Super Admin email address to generate a single-use password reset link.
        </p>

        {message ? (
          <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#137A4B]/30 bg-[#137A4B]/10 p-4 text-xs text-[#137A4B] dark:border-[#5FD39A]/30 dark:text-[#5FD39A]">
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
              <p className="rounded-lg border border-[#B3261E]/30 bg-[#B3261E]/10 px-3 py-2 text-xs text-[#B3261E]">
                {error}
              </p>
            )}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="sa-reset-email" className="text-xs font-medium">
                Email address
              </label>
              <input
                id="sa-reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com"
                className="h-10 w-full rounded-[10px] border border-[#DEDCD5] bg-[#F6F4EE] px-3 text-sm outline-none focus:border-[#4D6300] focus:bg-white dark:border-[#3A404A] dark:bg-[#1F232A] dark:focus:border-[#C8F53C]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-[#C8F53C] text-sm font-semibold text-[#14171C] hover:bg-[#bceb2d] disabled:opacity-60"
            >
              {loading && <Loader2 className="size-4 animate-spin" />}
              Send reset link
            </button>
          </form>
        )}

        <Link
          href="/superadmin"
          className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#5A606B] hover:text-[#14171C] dark:text-[#8A8F98] dark:hover:text-[#F6F4EE]"
        >
          <ArrowLeft className="size-3.5" /> Back to PASS Command sign in
        </Link>
      </div>
    </div>
  )
}
