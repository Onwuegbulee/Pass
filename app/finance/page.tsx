import type { Metadata } from 'next'
import { CommandShell } from '@/components/command/command-shell'
import { CommandFinance } from '@/components/command/command-finance'

export const metadata: Metadata = { title: 'Finance · PASS Command' }

export default function FinancePage() {
  return (
    <CommandShell title="Finance">
      <CommandFinance />
    </CommandShell>
  )
}
