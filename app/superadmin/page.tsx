'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react'
import { PassLogo } from '@/components/layout/pass-logo'

export default function SuperAdminLoginPage() {
  const router = useRouter()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return
        const data = await res.json().catch(() => ({}))
        if (data?.authenticated && data?.principalType === 'SUPER_ADMIN') {
          router.replace(
            data.superAdmin?.mustChangePassword
              ? '/superadmin/change-password'
              : '/superadmin/dashboard',
          )
        }
      })
      .catch(() => {})
  }, [router])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const cleanEmail = email.trim()
    if (!cleanEmail) {
      setError('Enter your Super Admin email address.')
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
          identifier: cleanEmail,
          password,
          rememberMe,
          portal: 'command',
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data?.error || 'Invalid credentials. Please verify your email and password.')
        setLoading(false)
        return
      }
      const target = data.mustChangePassword
        ? '/superadmin/change-password'
        : '/superadmin/dashboard'
      router.replace(target)
      router.refresh()
    } catch {
      setError('Network error while contacting the authentication service.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-dvh bg-[#F6F4EE] text-[#14171C] dark:bg-[#14171C] dark:text-[#F6F4EE] md:grid md:grid-cols-[minmax(0,0.48fr)_minmax(0,0.52fr)] lg:grid-cols-[minmax(0,0.46fr)_minmax(0,0.54fr)]">
      {/* Left Panel — Authentication */}
      <div className="flex min-h-dvh flex-col justify-between px-6 py-8 sm:px-10 md:px-10 lg:px-14 xl:px-20">
        <header className="flex items-center">
          <div className="flex flex-col gap-1">
            <PassLogo subtitle="Command" />
          </div>
        </header>

        <main className="mx-auto my-10 w-full max-w-[392px] animate-in fade-in duration-500">
          <p className="font-sans text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[#4D6300] dark:text-[#C8F53C]">
            Platform Administration
          </p>

          <h1 className="mt-2.5 font-display text-[36px] font-extrabold leading-[1.08] tracking-[-0.035em] text-[#14171C] dark:text-[#F6F4EE] lg:text-[42px]">
            Welcome back.
          </h1>
          <p className="mt-3 text-[14.5px] leading-relaxed text-[#5A606B] dark:text-[#8A8F98]">
            Sign in to your command centre to manage events, monitor operations and oversee the entire PASS platform.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-[10px] border border-[#B3261E]/25 bg-[#B3261E]/[0.07] px-3.5 py-2.5 text-[13px] font-medium leading-snug text-[#B3261E] dark:border-[#F2877F]/30 dark:bg-[#F2877F]/10 dark:text-[#F2877F]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-7 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="sa-email"
                className="text-[13px] font-medium text-[#14171C] dark:text-[#F6F4EE]"
              >
                Email address
              </label>
              <input
                id="sa-email"
                name="email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (error) setError('')
                }}
                placeholder="name@domain.com"
                className="h-11 w-full rounded-[10px] border border-[#DEDCD5] bg-white px-3.5 text-[14.5px] text-[#14171C] outline-none transition-all placeholder:text-[#8A8F98] focus:border-[#4D6300] focus:ring-2 focus:ring-[#C8F53C]/45 dark:border-[#3A404A] dark:bg-[#1A1E24] dark:text-[#F6F4EE] dark:focus:border-[#C8F53C]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="sa-password"
                  className="text-[13px] font-medium text-[#14171C] dark:text-[#F6F4EE]"
                >
                  Password
                </label>
                <Link
                  href="/superadmin/forgot-password"
                  className="text-[12.5px] font-medium text-[#4D6300] transition-colors hover:underline dark:text-[#C8F53C]"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="sa-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (error) setError('')
                  }}
                  placeholder="Enter your password"
                  className="h-11 w-full rounded-[10px] border border-[#DEDCD5] bg-white pl-3.5 pr-11 text-[14.5px] text-[#14171C] outline-none transition-all placeholder:text-[#8A8F98] focus:border-[#4D6300] focus:ring-2 focus:ring-[#C8F53C]/45 dark:border-[#3A404A] dark:bg-[#1A1E24] dark:text-[#F6F4EE] dark:focus:border-[#C8F53C]"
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

            <label className="mt-0.5 flex w-fit cursor-pointer items-center gap-2.5 text-[13px] text-[#5A606B] dark:text-[#8A8F98]">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="size-4 rounded border-[#DEDCD5] accent-[#4D6300] dark:border-[#3A404A] dark:accent-[#C8F53C]"
              />
              Remember me
            </label>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#C8F53C] px-5 text-[14px] font-semibold text-[#14171C] transition-all hover:bg-[#bceb2d] active:translate-y-px focus-visible:ring-2 focus-visible:ring-[#4D6300] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F4EE] disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-[#C8F53C] dark:focus-visible:ring-offset-[#14171C]"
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

          <div className="mt-7 flex items-center gap-2.5 border-t border-[#DEDCD5] pt-5 text-[12px] text-[#5A606B] dark:border-[#2A2F37] dark:text-[#8A8F98]">
            <ShieldCheck className="size-4 shrink-0 text-[#4D6300] dark:text-[#C8F53C]" strokeWidth={1.75} />
            <p>Secure administrative access. Your platform, under control.</p>
          </div>
        </main>

        <footer className="flex items-center justify-between text-[11.5px] text-[#8A8F98]">
          <span>One Platform. Every Entry.</span>
          <span className="hidden sm:inline">© {new Date().getFullYear()} PASS</span>
        </footer>
      </div>

      {/* Right Panel — Command Centre Visual */}
      <aside className="relative hidden overflow-hidden bg-[#14171C] md:block">
        <Image
          src="/events/command-venue.jpg"
          alt="Elevated twilight view of a flagship conference venue and stadium complex with illuminated access plazas"
          fill
          priority
          sizes="(min-width: 1024px) 54vw, (min-width: 768px) 52vw, 0vw"
          className="object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#14171C]/92 via-[#14171C]/32 to-[#14171C]/18"
        />

        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 p-9 lg:p-12 xl:p-14">
          <div className="flex items-center gap-2.5">
            <span className="h-[2px] w-7 bg-[#C8F53C]" aria-hidden="true" />
            <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C8F53C]">
              PASS Command
            </span>
          </div>
          <p className="max-w-lg font-display text-[28px] font-extrabold leading-[1.15] tracking-[-0.025em] text-[#F6F4EE] text-balance lg:text-[34px]">
            One platform. Every entry.
          </p>
          <p className="max-w-md text-[14.5px] leading-relaxed text-[#F6F4EE]/75">
            The intelligence behind seamless event access.
          </p>
        </div>
      </aside>
    </div>
  )
}
