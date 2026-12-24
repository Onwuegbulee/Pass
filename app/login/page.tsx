'use client'

import { Suspense, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Eye, EyeOff, Loader2, Lock } from 'lucide-react'
import { PassLogo, PassMark } from '@/components/layout/pass-logo'

function OperationsLoginForm() {
  const router = useRouter()

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const cleanId = identifier.trim()
    if (!cleanId) {
      setError('Enter your event account login identifier or email.')
      return
    }
    if (!password) {
      setError('Enter your password to continue.')
      return
    }

    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: cleanId,
          password,
          rememberMe,
          portal: 'operations',
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data?.error || 'Unable to sign in. Check your event account credentials.')
        setLoading(false)
        return
      }
      if (!data?.redirectTo) {
        setError('Unable to locate your assigned Operations workspace. Contact your event coordinator.')
        setLoading(false)
        return
      }
      router.replace(data.redirectTo)
      router.refresh()
    } catch {
      setError('Network error while contacting PASS Operations. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-dvh bg-[#F6F4EE] text-[#14171C] dark:bg-[#14171C] dark:text-[#F6F4EE] md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
      {/* Left section: Dedicated PASS Operations Login Panel */}
      <div className="flex min-h-dvh flex-col justify-between px-6 py-8 sm:px-10 md:px-10 lg:px-14 xl:px-20">
        <header className="flex items-center justify-between">
          <PassLogo subtitle="Operations" />
        </header>

        <main className="mx-auto my-10 w-full max-w-[400px]">
          <div className="mb-3 inline-flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4D6300] dark:bg-[#C8F53C]" />
            <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#4D6300] dark:text-[#C8F53C]">
              PASS Operations
            </span>
          </div>

          <h1 className="font-display text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[#14171C] dark:text-[#F6F4EE] sm:text-[36px]">
            Welcome back.
          </h1>
          <p className="mt-2.5 text-[14px] leading-relaxed text-[#5A606B] dark:text-[#8A8F98]">
            Sign in to manage your event operations, ticketing and access.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-[#B3261E]/25 bg-[#B3261E]/[0.07] px-3.5 py-2.5 text-[13px] font-medium leading-snug text-[#B3261E] dark:border-[#F2877F]/30 dark:bg-[#F2877F]/10 dark:text-[#F2877F]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-7 flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="event-identifier"
                className="text-[12.5px] font-medium text-[#14171C] dark:text-[#F6F4EE]"
              >
                Event account login identifier
              </label>
              <input
                id="event-identifier"
                name="identifier"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value)
                  if (error) setError('')
                }}
                placeholder="e.g. event@ops.pass.ng"
                className="h-11 w-full rounded-[10px] border border-[#DEDCD5] bg-white px-3.5 text-[14px] text-[#14171C] outline-none transition-colors placeholder:text-[#8A8F98] focus:border-[#4D6300] focus:ring-2 focus:ring-[#C8F53C]/45 dark:border-[#3A404A] dark:bg-[#1A1E24] dark:text-[#F6F4EE] dark:focus:border-[#C8F53C]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="event-password"
                  className="text-[12.5px] font-medium text-[#14171C] dark:text-[#F6F4EE]"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-[12.5px] font-medium text-[#4D6300] transition-colors hover:underline dark:text-[#C8F53C]"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="event-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (error) setError('')
                  }}
                  placeholder="Enter your password"
                  className="h-11 w-full rounded-[10px] border border-[#DEDCD5] bg-white pl-3.5 pr-11 text-[14px] text-[#14171C] outline-none transition-colors placeholder:text-[#8A8F98] focus:border-[#4D6300] focus:ring-2 focus:ring-[#C8F53C]/45 dark:border-[#3A404A] dark:bg-[#1A1E24] dark:text-[#F6F4EE] dark:focus:border-[#C8F53C]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-[#5A606B] transition-colors hover:text-[#14171C] dark:text-[#8A8F98] dark:hover:text-[#F6F4EE]"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <label className="flex w-fit cursor-pointer items-center gap-2.5 text-[13px] text-[#5A606B] dark:text-[#8A8F98]">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="size-4 rounded border-[#DEDCD5] accent-[#4D6300] dark:border-[#3A404A] dark:accent-[#C8F53C]"
              />
              Remember me on this device
            </label>

            <button
              type="submit"
              disabled={loading}
              className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#C8F53C] px-5 text-[14px] font-semibold text-[#14171C] transition-colors hover:bg-[#bceb2d] focus-visible:ring-2 focus-visible:ring-[#4D6300] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F4EE] disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-[#C8F53C] dark:focus-visible:ring-offset-[#14171C]"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight className="size-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-7 flex items-start gap-2.5 border-t border-[#DEDCD5] pt-5 text-[12px] leading-relaxed text-[#5A606B] dark:border-[#2A2F37] dark:text-[#8A8F98]">
            <Lock className="mt-0.5 size-3.5 shrink-0 text-[#4D6300] dark:text-[#C8F53C]" />
            <p>
              Each event workspace is strictly isolated and encrypted. You will be taken directly to your assigned event upon sign-in.
            </p>
          </div>
        </main>

        <footer className="flex items-center justify-between text-[12px] text-[#8A8F98]">
          <span>One Platform. Every Entry.</span>
          <span className="hidden sm:inline">© {new Date().getFullYear()} PASS</span>
        </footer>
      </div>

      {/* Right section: Event Entry Operations Visual */}
      <aside className="relative hidden overflow-hidden bg-[#14171C] md:block">
        <Image
          src="/events/operations-entry.jpg"
          alt="Event operations attendant scanning a digital ticket at a modern venue entrance"
          fill
          priority
          sizes="(min-width: 1024px) 52vw, (min-width: 768px) 46vw, 0vw"
          className="object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#14171C]/90 via-[#14171C]/20 to-[#14171C]/15"
        />

        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 p-8 lg:p-12">
          <div className="flex items-center gap-2.5">
            <PassMark className="size-7" />
            <span className="font-display text-sm font-bold tracking-tight text-[#F6F4EE]">
              PASS Operations
            </span>
          </div>
          <p className="max-w-md font-display text-[24px] font-bold leading-[1.2] tracking-[-0.02em] text-[#F6F4EE] text-balance lg:text-[28px]">
            Built for orderly gates, verified entries, and real-time event control.
          </p>
          <p className="text-[12px] font-medium uppercase tracking-[0.18em] text-[#C8F53C]">
            One Platform. Every Entry.
          </p>
        </div>
      </aside>
    </div>
  )
}

export default function OperationsLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#F6F4EE] dark:bg-[#14171C]" />}>
      <OperationsLoginForm />
    </Suspense>
  )
}
