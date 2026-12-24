'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Inbox, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Panel, PanelHeader, StatusPill } from '@/components/dashboard/panel'
import { FormField, OpsPageHeader, fieldInputClass, fieldTextareaClass } from '@/components/ops/ops-primitives'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatNumber } from '@/lib/format'
import type { EnquiryStatus } from '@/lib/command-types'
import { useCommand } from './command-provider'

const STATUSES: EnquiryStatus[] = [
  'New',
  'Contacted',
  'Discussion',
  'Proposal Sent',
  'Negotiation',
  'Converted',
  'Declined',
]

export function CommandEnquiries() {
  const { data, refresh, setPrefillEnquiryId } = useCommand()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    clientName: '',
    organisation: '',
    email: '',
    phone: '',
    proposedEvent: '',
    eventDate: '2027-06-12',
    eventLocation: 'Port Harcourt, Rivers State',
    estimatedAttendance: 1000,
    category: 'Business',
    requirements: '',
  })

  if (!data) return null

  async function createEnquiry(e: React.FormEvent) {
    e.preventDefault()
    const res = await fetch('/api/command/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    if (res.ok) {
      toast.success('Client enquiry recorded (no client account created)')
      setOpen(false)
      await refresh()
    } else {
      toast.error('Please fill required enquiry fields.')
    }
  }

  async function updateStatus(id: string, status: EnquiryStatus) {
    const res = await fetch('/api/command/enquiries', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    })
    if (res.ok) {
      toast.success(`Enquiry moved to ${status}`)
      await refresh()
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <OpsPageHeader
        eyebrow="PASS Command · Client Pipeline"
        title="Enquiries"
        description="Track prospective event clients and convert approved enquiries into full Events + Event-Owned Accounts."
        actions={
          <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime">
            <Plus className="size-4" /> Log Enquiry
          </button>
        }
      />

      <Panel>
        <PanelHeader icon={Inbox} title="Enquiries Directory" description="Converting an enquiry prefills the Event Wizard — no client login is ever created" />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead>
              <tr className="border-y border-border text-[11px] uppercase tracking-wider text-subtle">
                <th className="px-5 py-2.5">Ref</th>
                <th className="px-3 py-2.5">Proposed Event</th>
                <th className="px-3 py-2.5">Client / Organisation</th>
                <th className="px-3 py-2.5">Date &amp; Location</th>
                <th className="px-3 py-2.5 text-right">Attendance</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-5 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {data.enquiries.map((enq) => (
                <tr key={enq.id} className="border-b border-border last:border-0">
                  <td className="px-5 py-3 font-mono font-semibold">{enq.reference}</td>
                  <td className="px-3 py-3 font-medium text-foreground">{enq.proposedEvent}</td>
                  <td className="px-3 py-3">
                    <span className="block font-medium">{enq.organisation}</span>
                    <span className="block text-muted-foreground">{enq.clientName} · {enq.email}</span>
                  </td>
                  <td className="px-3 py-3 text-muted-foreground">{enq.eventDate} · {enq.eventLocation}</td>
                  <td className="px-3 py-3 text-right font-display font-bold tabular">{formatNumber(enq.estimatedAttendance)}</td>
                  <td className="px-3 py-3">
                    <select
                      value={enq.status}
                      disabled={enq.status === 'Converted'}
                      onChange={(e) => updateStatus(enq.id, e.target.value as EnquiryStatus)}
                      className="h-8 rounded-md border border-border bg-surface px-2 text-xs font-medium"
                    >
                      {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="px-5 py-3 text-right">
                    {enq.status === 'Converted' ? (
                      <StatusPill tone="success">Converted</StatusPill>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setPrefillEnquiryId(enq.id)
                          router.push('/superadmin/events')
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-lime px-3 font-semibold text-on-lime"
                      >
                        Convert <ArrowRight className="size-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Log Prospective Client Enquiry</DialogTitle></DialogHeader>
          <form onSubmit={createEnquiry}>
            <DialogBody className="grid gap-3 sm:grid-cols-2">
              <FormField label="Client name" required><input type="text" required value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} className={fieldInputClass} /></FormField>
              <FormField label="Organisation"><input type="text" value={form.organisation} onChange={(e) => setForm({ ...form, organisation: e.target.value })} className={fieldInputClass} /></FormField>
              <FormField label="Email" required><input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={fieldInputClass} /></FormField>
              <FormField label="Phone"><input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={fieldInputClass} /></FormField>
              <div className="sm:col-span-2"><FormField label="Proposed event" required><input type="text" required value={form.proposedEvent} onChange={(e) => setForm({ ...form, proposedEvent: e.target.value })} className={fieldInputClass} /></FormField></div>
              <FormField label="Proposed date"><input type="date" value={form.eventDate} onChange={(e) => setForm({ ...form, eventDate: e.target.value })} className={fieldInputClass} /></FormField>
              <FormField label="Estimated attendance"><input type="number" value={form.estimatedAttendance} onChange={(e) => setForm({ ...form, estimatedAttendance: Number(e.target.value) })} className={fieldInputClass} /></FormField>
              <div className="sm:col-span-2"><FormField label="Requirements"><textarea rows={2} value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} className={fieldTextareaClass} /></FormField></div>
            </DialogBody>
            <DialogFooter>
              <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-lg border border-border px-3.5 text-xs">Cancel</button>
              <button type="submit" className="h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">Save Enquiry</button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
