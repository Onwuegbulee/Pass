import type { Metadata } from 'next'
import { AppShell } from '@/components/layout/app-shell'
import { ReportsModule } from '@/components/modules/reports-module'

export const metadata: Metadata = { title: 'Reports & Analytics · PASS Operations' }

export default function ReportsPage() {
  return (
    <AppShell pageId="reports">
      <ReportsModule />
    </AppShell>
  )
}
