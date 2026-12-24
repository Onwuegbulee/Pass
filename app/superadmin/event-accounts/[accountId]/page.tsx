import type { Metadata } from 'next'
import { CommandShell } from '@/components/command/command-shell'
import { CommandEventAccounts } from '@/components/command/command-event-accounts'

export const metadata: Metadata = { title: 'Event Account Details · PASS Command' }

export default async function SuperAdminEventAccountDetailPage({
  params,
}: {
  params: Promise<{ accountId: string }>
}) {
  const { accountId } = await params
  return (
    <CommandShell title="Event Account Details">
      <CommandEventAccounts initialAccountId={accountId} />
    </CommandShell>
  )
}
