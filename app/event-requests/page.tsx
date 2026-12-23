import type { Metadata } from 'next'
import { AppShell } from '@/components/layout/app-shell'
import { EventRequestsModule } from '@/components/modules/event-requests-module'

export const metadata: Metadata = { title: 'Event Requests · PASS Operations' }

export default function EventRequestsPage() {
  return (
    <AppShell pageId="event-requests">
      <EventRequestsModule />
    </AppShell>
  )
}
