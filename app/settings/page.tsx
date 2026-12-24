import type { Metadata } from 'next'
import { CommandShell } from '@/components/command/command-shell'
import { CommandSettings } from '@/components/command/command-settings'

export const metadata: Metadata = { title: 'Settings · PASS Command' }

export default function SettingsPage() {
  return (
    <CommandShell title="Settings">
      <CommandSettings />
    </CommandShell>
  )
}
