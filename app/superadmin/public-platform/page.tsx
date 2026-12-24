import type { Metadata } from 'next'
import { CommandShell } from '@/components/command/command-shell'
import { CommandPublicPlatform } from '@/components/command/command-public-platform'

export const metadata: Metadata = { title: 'Public Platform · PASS Command' }

export default function SuperAdminPublicPlatformPage() {
  return (
    <CommandShell title="Public Platform">
      <CommandPublicPlatform />
    </CommandShell>
  )
}
