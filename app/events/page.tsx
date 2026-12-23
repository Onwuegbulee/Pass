import type { Metadata } from 'next'
import { AppShell } from '@/components/layout/app-shell'
import { EventsModule } from '@/components/modules/events-module'

export const metadata: Metadata = { title: 'Events · PASS Operations' }

export default function EventsPage() {
  return (
    <AppShell pageId="events">
      <EventsModule />
    </AppShell>
  )
}
