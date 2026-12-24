import type { Metadata } from 'next'
import { CommandShell } from '@/components/command/command-shell'
import { CommandEventAccounts } from '@/components/command/command-event-accounts'

export const metadata: Metadata = { title: 'Event Accounts · PASS Command' }

export default function SuperAdminEventAccountsPage() {
  return (
    <CommandShell title="Event Accounts">
      <CommandEventAccounts />
    </CommandShell>
  )
}
