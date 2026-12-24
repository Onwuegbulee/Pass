import type { Metadata } from 'next'
import { CommandShell } from '@/components/command/command-shell'
import { CommandProfile } from '@/components/command/command-profile'

export const metadata: Metadata = { title: 'Super Admin Profile · PASS Command' }

export default function SuperAdminProfilePage() {
  return (
    <CommandShell title="Super Admin Profile">
      <CommandProfile />
    </CommandShell>
  )
}
