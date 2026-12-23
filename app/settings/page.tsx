import type { Metadata } from 'next'
import { AppShell } from '@/components/layout/app-shell'
import { SettingsModule } from '@/components/modules/settings-module'

export const metadata: Metadata = { title: 'Settings · PASS Operations' }

export default function SettingsPage() {
  return (
    <AppShell pageId="settings">
      <SettingsModule />
    </AppShell>
  )
}
