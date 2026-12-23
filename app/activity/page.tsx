import type { Metadata } from 'next'
import { AppShell } from '@/components/layout/app-shell'
import { ActivityModule } from '@/components/modules/activity-module'

export const metadata: Metadata = { title: 'Activity & Audit Logs · PASS Operations' }

export default function ActivityPage() {
  return (
    <AppShell pageId="activity">
      <ActivityModule />
    </AppShell>
  )
}
