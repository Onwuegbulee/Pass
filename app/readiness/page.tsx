import type { Metadata } from 'next'
import { AppShell } from '@/components/layout/app-shell'
import { ReadinessModule } from '@/components/modules/readiness-module'

export const metadata: Metadata = { title: 'Event Readiness · PASS Operations' }

export default function ReadinessPage() {
  return (
    <AppShell pageId="readiness">
      <ReadinessModule />
    </AppShell>
  )
}
