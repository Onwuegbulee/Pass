import type { Metadata } from 'next'
import { CommandShell } from '@/components/command/command-shell'
import { CommandAudit } from '@/components/command/command-audit'

export const metadata: Metadata = { title: 'Audit & Security · PASS Command' }

export default function SuperAdminAuditPage() {
  return (
    <CommandShell title="Audit & Security">
      <CommandAudit />
    </CommandShell>
  )
}
