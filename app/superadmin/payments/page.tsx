import type { Metadata } from 'next'
import { CommandShell } from '@/components/command/command-shell'
import { CommandPayments } from '@/components/command/command-payments'

export const metadata: Metadata = { title: 'Payments · PASS Command' }

export default function SuperAdminPaymentsPage() {
  return (
    <CommandShell title="Payments">
      <CommandPayments />
    </CommandShell>
  )
}
