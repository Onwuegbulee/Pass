import type { Metadata } from 'next'
import { CommandShell } from '@/components/command/command-shell'
import { CommandOperations } from '@/components/command/command-operations'

export const metadata: Metadata = { title: 'Operations Management · PASS Command' }

export default function SuperAdminOperationsPage() {
  return (
    <CommandShell title="Operations Management">
      <CommandOperations />
    </CommandShell>
  )
}
