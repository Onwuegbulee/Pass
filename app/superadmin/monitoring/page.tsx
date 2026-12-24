import type { Metadata } from 'next'
import { CommandShell } from '@/components/command/command-shell'
import { CommandMonitoring } from '@/components/command/command-monitoring'

export const metadata: Metadata = { title: 'System Monitoring · PASS Command' }

export default function SuperAdminMonitoringPage() {
  return (
    <CommandShell title="System Monitoring">
      <CommandMonitoring />
    </CommandShell>
  )
}
