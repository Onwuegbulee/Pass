import type { Metadata } from 'next'
import { AppShell } from '@/components/layout/app-shell'
import { OrdersModule } from '@/components/modules/orders-module'

export const metadata: Metadata = { title: 'Orders & Transactions · PASS Operations' }

export default function OrdersPage() {
  return (
    <AppShell pageId="orders">
      <OrdersModule />
    </AppShell>
  )
}
