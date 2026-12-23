import type { Metadata } from 'next'
import { AppShell } from '@/components/layout/app-shell'
import { TeamModule } from '@/components/modules/team-module'

export const metadata: Metadata = { title: 'Team & Permissions · PASS Operations' }

export default function TeamPage() {
  return (
    <AppShell pageId="team">
      <TeamModule />
    </AppShell>
  )
}
