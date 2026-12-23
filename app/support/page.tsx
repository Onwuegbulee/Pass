import type { Metadata } from 'next'
import { AppShell } from '@/components/layout/app-shell'
import { SupportModule } from '@/components/modules/support-module'

export const metadata: Metadata = { title: 'Support & Incidents · PASS Operations' }

export default function SupportPage() {
  return (
    <AppShell pageId="support">
      <SupportModule />
    </AppShell>
  )
}
