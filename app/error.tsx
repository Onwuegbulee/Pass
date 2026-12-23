'use client'

import Link from 'next/link'
import { AlertTriangle, RefreshCw } from 'lucide-react'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center px-6">
      <div className="max-w-md rounded-2xl border border-border bg-surface p-6 text-center shadow-soft">
        <span className="mx-auto flex size-11 items-center justify-center rounded-xl border border-error/30 bg-error/10 text-error">
          <AlertTriangle className="size-5" />
        </span>
        <h1 className="mt-4 font-display text-lg font-extrabold">Something went wrong</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {error.message || 'An unexpected interface error occurred in PASS Operations.'}
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime"
          >
            <RefreshCw className="size-3.5" /> Try again
          </button>
          <Link
            href="/"
            className="inline-flex h-9 items-center rounded-lg border border-border px-4 text-xs font-semibold hover:bg-tonal"
          >
            Return to Overview
          </Link>
        </div>
      </div>
    </div>
  )
}
