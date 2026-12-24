import type { Metadata } from 'next'
import { CommandShell } from '@/components/command/command-shell'
import { CommandReports } from '@/components/command/command-reports'

export const metadata: Metadata = { title: 'Reports & Analytics · PASS Command' }

export default function SuperAdminReportsPage() {
  return (
    <CommandShell title="Reports & Analytics">
      <CommandReports />
    </CommandShell>
  )
}
