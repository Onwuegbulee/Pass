import type { Metadata } from 'next'
import { AppShell } from '@/components/layout/app-shell'
import { ScannersModule } from '@/components/modules/scanners-module'

export const metadata: Metadata = { title: 'Scanners & Gates · PASS Operations' }

export default function ScannersPage() {
  return (
    <AppShell pageId="scanners">
      <ScannersModule />
    </AppShell>
  )
}
