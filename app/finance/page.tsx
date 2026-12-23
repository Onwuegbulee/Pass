import type { Metadata } from 'next'
import { AppShell } from '@/components/layout/app-shell'
import { FinanceModule } from '@/components/modules/finance-module'

export const metadata: Metadata = { title: 'Finance · PASS Operations' }

export default function FinancePage() {
  return (
    <AppShell pageId="finance">
      <FinanceModule />
    </AppShell>
  )
}
