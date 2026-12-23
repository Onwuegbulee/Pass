import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { AppShell } from '@/components/layout/app-shell'

export default function NotFound() {
  return (
    <AppShell crumbs={[{ label: 'Not Found' }]}>
      <div className="mx-auto flex max-w-xl flex-col items-start gap-4 px-6 py-24">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-subtle">404</p>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">
          This PASS Operations route does not exist
        </h1>
        <p className="text-sm text-muted-foreground">
          Use the sidebar or return to the Overview command centre.
        </p>
        <Link
          href="/"
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-lime px-4 text-[13px] font-semibold text-on-lime hover:bg-lime/85"
        >
          <ArrowLeft className="size-4" />
          Back to Overview
        </Link>
      </div>
    </AppShell>
  )
}
