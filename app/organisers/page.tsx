import type { Metadata } from 'next'
import { AppShell } from '@/components/layout/app-shell'
import { OrganisersModule } from '@/components/modules/organisers-module'

export const metadata: Metadata = { title: 'Organisers · PASS Operations' }

export default function OrganisersPage() {
  return (
    <AppShell pageId="organisers">
      <OrganisersModule />
    </AppShell>
  )
}
