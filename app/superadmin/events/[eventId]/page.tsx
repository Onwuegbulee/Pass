import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CommandShell } from '@/components/command/command-shell'
import { CommandEvents } from '@/components/command/command-events'

export const metadata: Metadata = { title: 'Event Details · PASS Command' }

export default async function SuperAdminEventDetailPage({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = await params
  return (
    <CommandShell title="Event Details">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-tonal" />}>
        <CommandEvents initialEventId={eventId} />
      </Suspense>
    </CommandShell>
  )
}
