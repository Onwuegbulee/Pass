import type { Metadata } from 'next'
import { CommandShell } from '@/components/command/command-shell'
import { CommandEnquiries } from '@/components/command/command-enquiries'

export const metadata: Metadata = { title: 'Enquiries · PASS Command' }

export default function SuperAdminEnquiriesPage() {
  return (
    <CommandShell title="Enquiries">
      <CommandEnquiries />
    </CommandShell>
  )
}
