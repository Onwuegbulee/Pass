import type { Metadata } from 'next'
import { AppShell } from '@/components/layout/app-shell'
import { AttendeesModule } from '@/components/modules/attendees-module'

export const metadata: Metadata = { title: 'Attendees · PASS Operations' }

export default function AttendeesPage() {
  return (
    <AppShell pageId="attendees">
      <AttendeesModule />
    </AppShell>
  )
}
