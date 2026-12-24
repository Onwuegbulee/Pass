import type { Metadata } from 'next'
import { CommandShell } from '@/components/command/command-shell'
import { CommandOverview } from '@/components/command/command-overview'

export const metadata: Metadata = { title: 'Overview · PASS Command' }

export default function CommandOverviewPage() {
  return (
    <CommandShell title="Overview">
      <CommandOverview />
    </CommandShell>
  )
}
