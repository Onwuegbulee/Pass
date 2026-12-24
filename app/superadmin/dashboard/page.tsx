import type { Metadata } from 'next'
import { CommandShell } from '@/components/command/command-shell'
import { CommandOverview } from '@/components/command/command-overview'

export const metadata: Metadata = { title: 'Dashboard · PASS Command' }

export default function SuperAdminDashboardPage() {
  return (
    <CommandShell title="Overview">
      <CommandOverview />
    </CommandShell>
  )
}
