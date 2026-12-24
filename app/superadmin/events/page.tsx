import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CommandShell } from '@/components/command/command-shell'
import { CommandEvents } from '@/components/command/command-events'

export const metadata: Metadata = { title: 'Events · PASS Command' }

export default function SuperAdminEventsPage() {
  return (
    <CommandShell title="Events">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-tonal" />}>
        <CommandEvents />
      </Suspense>
    </CommandShell>
  )
}
