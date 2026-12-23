import type { Metadata } from 'next'
import { AppShell } from '@/components/layout/app-shell'
import { TicketsModule } from '@/components/modules/tickets-module'

export const metadata: Metadata = { title: 'Tickets · PASS Operations' }

export default function TicketsPage() {
  return (
    <AppShell pageId="tickets">
      <TicketsModule />
    </AppShell>
  )
}
