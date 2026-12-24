'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, CheckCircle2, Download, Loader2, LogOut, Plus, QrCode, ShieldCheck, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { PassLogo } from '@/components/layout/pass-logo'
import { Panel, PanelHeader, StatusPill } from '@/components/dashboard/panel'
import { DetailKv, FormField, SectionTabs, fieldInputClass, fieldTextareaClass } from '@/components/ops/ops-primitives'
import { downloadCsv } from '@/lib/export'
import { formatNaira, formatNumber } from '@/lib/format'

interface WorkspacePayload {
  accessMode: 'SUPER_ADMIN_OVERRIDE' | 'EVENT_ACCOUNT'
  event: { id: string; eventCode: string; name: string; venue: string; city: string; status: string; capacity: number; timezone: string }
  client?: { name: string; contactName: string; email: string }
  account?: { accountCode: string; loginIdentifier: string; status: string }
  workspace?: { status: string; ticketingProgressPct: number; setupChecklist: { id: string; label: string; done: boolean }[] }
  ticketTypes: { id: string; name: string; priceNgn: number; capacity: number; sold: number; reserved?: number; perOrderLimit?: number; published?: boolean }[]
  tickets: { id: string; ticketCode: string; qrPayload: string; ticketTypeName: string; holderName: string; holderEmail: string; status: string; orderRef: string }[]
  gates: { id: string; name: string; location: string; active: boolean }[]
  checkIns: { id: string; ticketCode: string; gateName: string; scannedBy: string; checkedAt: string }[]
  disputes: { id: string; reference: string; orderRef?: string; customerName: string; customerEmail: string; subject: string; description: string; evidenceNotes: string[]; status: string; resolution?: string; handledByStaff?: string; updatedAt: string }[]
  orders: { id: string; reference: string; customerName: string; customerEmail: string; quantity: number; ticketTypeName: string; totalNgn: number; status: string }[]
  payments: { id: string; transactionRef: string; orderRef: string; amountNgn: number; method: string; status: string; webhookStatus: string }[]
  attendees: { id: string; name: string; email: string; ticketCode: string; ticketType: string; checkedIn: boolean; gateName: string | null }[]
  finance: {
    grossSalesNgn: number
    serviceFeesNgn: number
    gatewayFeesNgn: number
    refundsNgn: number
    netRevenueNgn: number
    settledNgn: number
    pendingSettlementNgn: number
    outstandingPayableNgn: number
  }
  auditLogs: { id: string; reference: string; action: string; actor: string; performedByStaff?: string; timestamp: string }[]
}

export default function EventWorkspacePage() {
  const { eventId } = useParams<{ eventId: string }>()
  const router = useRouter()

  const [data, setData] = useState<WorkspacePayload | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'overview' | 'ticketing' | 'orders' | 'tickets' | 'checkin' | 'disputes' | 'finance' | 'activity'>('overview')

  // Internal PASS staff accountability tag (optional, logged on actions alongside the event-owned account)
  const [staffTag, setStaffTag] = useState('')

  // Disputes form
  const [disputeForm, setDisputeForm] = useState({ customerName: '', customerEmail: '', orderRef: '', subject: '', description: '' })

  // Ticketing forms
  const [tierForm, setTierForm] = useState({ name: '', priceNgn: 0, capacity: 100, perOrderLimit: 6 })
  const [orderForm, setOrderForm] = useState({ ticketTypeId: '', quantity: 1, customerName: '', customerEmail: '' })
  const [submitting, setSubmitting] = useState(false)

  // Check-in & Gate forms
  const [gateForm, setGateForm] = useState({ name: '', location: '' })
  const [scanInput, setScanInput] = useState('')
  const [scanGate, setScanGate] = useState('Main Gate')
  const [scanResult, setScanResult] = useState<{ ok: boolean; message: string } | null>(null)

  const loadWorkspace = useCallback(async () => {
    try {
      const res = await fetch(`/api/workspace/${encodeURIComponent(eventId)}`, { cache: 'no-store' })
      if (res.status === 401) {
        router.replace('/login')
        return
      }
      const json = await res.json()
      if (!res.ok) setError(json.error || 'Access denied.')
      else {
        setData(json)
        setError('')
        if (!orderForm.ticketTypeId && json.ticketTypes?.length > 0) {
          setOrderForm((prev) => ({ ...prev, ticketTypeId: json.ticketTypes[0].id }))
        }
        if (json.gates?.length > 0 && scanGate === 'Main Gate') {
          setScanGate(json.gates[0].name)
        }
      }
    } catch {
      setError('Could not load event workspace.')
    } finally {
      setLoading(false)
    }
  }, [eventId, router, orderForm.ticketTypeId, scanGate])

  useEffect(() => {
    loadWorkspace()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId])

  async function signOut() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.replace('/login')
  }

  async function createTier(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    const res = await fetch(`/api/workspace/${encodeURIComponent(eventId)}/ticketing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create_tier', ...tierForm }),
    })
    const json = await res.json().catch(() => ({}))
    setSubmitting(false)
    if (!res.ok) {
      toast.error(json.error || 'Could not create ticket category.')
      return
    }
    toast.success(`Created ticket category: ${json.tier.name}`)
    setTierForm({ name: '', priceNgn: 0, capacity: 100, perOrderLimit: 6 })
    await loadWorkspace()
  }

  async function createOrder(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    const res = await fetch(`/api/workspace/${encodeURIComponent(eventId)}/ticketing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create_order', ...orderForm }),
    })
    const json = await res.json().catch(() => ({}))
    setSubmitting(false)
    if (!res.ok) {
      toast.error(json.error || 'Could not create order.')
      return
    }
    if (json.requiresPayment) {
      toast.success(`Order ${json.order.reference} reserved awaiting Paystack payment`)
    } else {
      toast.success(`Issued ${json.issuedTickets.length} free QR ticket(s) for ${json.order.reference}`)
    }
    setOrderForm((prev) => ({ ...prev, customerName: '', customerEmail: '', quantity: 1 }))
    await loadWorkspace()
  }

  async function handleScan(e: React.FormEvent) {
    e.preventDefault()
    if (!scanInput.trim()) return
    const res = await fetch(`/api/workspace/${encodeURIComponent(eventId)}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'scan', qrOrCode: scanInput.trim(), gateName: scanGate }),
    })
    const json = await res.json().catch(() => ({}))
    if (res.ok) {
      setScanResult({ ok: true, message: `ADMITTED: ${json.ticket.ticketCode} (${json.ticket.holderName}) at ${json.checkIn.gateName}` })
      setScanInput('')
      toast.success('Ticket admitted')
      await loadWorkspace()
    } else {
      setScanResult({ ok: false, message: json.error || 'Ticket rejected.' })
      toast.error(json.error || 'Ticket rejected')
    }
  }

  async function toggleTierPublish(tierId: string, published: boolean) {
    const res = await fetch(`/api/workspace/${encodeURIComponent(eventId)}/ticketing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_publish', ticketTypeId: tierId, published, performedByStaff: staffTag || undefined }),
    })
    if (res.ok) {
      toast.success(published ? 'Ticket category published' : 'Ticket category unpublished')
      await loadWorkspace()
    }
  }

  async function createDispute(e: React.FormEvent) {
    e.preventDefault()
    const res = await fetch(`/api/workspace/${encodeURIComponent(eventId)}/disputes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...disputeForm, handledByStaff: staffTag || undefined }),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      toast.error(json.error || 'Could not log dispute.')
      return
    }
    toast.success(`Dispute ${json.dispute.reference} logged`)
    setDisputeForm({ customerName: '', customerEmail: '', orderRef: '', subject: '', description: '' })
    await loadWorkspace()
  }

  async function updateDisputeStatus(id: string, status: string) {
    const res = await fetch(`/api/workspace/${encodeURIComponent(eventId)}/disputes`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status, handledByStaff: staffTag || undefined }),
    })
    if (res.ok) {
      toast.success(`Dispute updated to ${status}`)
      await loadWorkspace()
    }
  }

  async function addGate(e: React.FormEvent) {
    e.preventDefault()
    if (!gateForm.name.trim()) return
    const res = await fetch(`/api/workspace/${encodeURIComponent(eventId)}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create_gate', ...gateForm }),
    })
    if (res.ok) {
      toast.success(`Added gate ${gateForm.name}`)
      setGateForm({ name: '', location: '' })
      await loadWorkspace()
    }
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-border bg-surface px-5 md:px-8">
        <div className="flex items-center gap-4">
          <PassLogo subtitle="Operations" />
          {data && (
            <span className="hidden rounded-md bg-tonal px-2.5 py-1 font-mono text-xs text-muted-foreground sm:inline">
              {data.event.eventCode} · Isolated Workspace
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {data?.accessMode === 'SUPER_ADMIN_OVERRIDE' && (
            <Link
              href="/superadmin/operations"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
            >
              <ArrowLeft className="size-3.5" /> Back to PASS Command
            </Link>
          )}
          <button
            type="button"
            onClick={signOut}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-error/40 bg-error/10 px-3 text-xs font-semibold text-error"
          >
            <LogOut className="size-3.5" /> Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] p-5 md:p-8">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading isolated event workspace…
          </div>
        ) : error ? (
          <div className="mx-auto max-w-md rounded-2xl border border-error/30 bg-surface p-7 text-center">
            <h1 className="font-display text-xl font-extrabold text-error">Access Denied</h1>
            <p className="mt-2 text-xs text-muted-foreground">{error}</p>
            <Link href="/login" className="mt-4 inline-flex h-9 items-center rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">
              Return to Sign In
            </Link>
          </div>
        ) : data ? (
          <div className="flex flex-col gap-5">
            {data.accessMode === 'SUPER_ADMIN_OVERRIDE' && (
              <div className="flex items-center gap-2 rounded-xl border border-brand/40 bg-lime/15 px-4 py-2.5 text-xs font-medium text-foreground">
                <ShieldCheck className="size-4 text-brand-ink" />
                Super Admin Administrative Override active — this access is recorded in Audit Logs.
              </div>
            )}

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="font-mono text-xs text-subtle">{data.event.eventCode} · {data.account?.accountCode}</p>
                <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight">{data.event.name}</h1>
                <p className="mt-1 text-sm text-muted-foreground">{data.event.venue}, {data.event.city} · {data.event.timezone}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={staffTag}
                  onChange={(e) => setStaffTag(e.target.value)}
                  placeholder="Acting PASS staff name (for audit)"
                  className="h-9 w-56 rounded-lg border border-border bg-surface px-3 text-xs outline-none focus:border-brand"
                />
                <StatusPill tone="lime" dot>{data.event.status}</StatusPill>
              </div>
            </div>

            <SectionTabs
              value={tab}
              onChange={setTab}
              tabs={[
                { id: 'overview', label: 'Overview' },
                { id: 'ticketing', label: 'Ticketing', badge: data.ticketTypes.length },
                { id: 'orders', label: 'Orders & Payments', badge: data.orders.length },
                { id: 'tickets', label: 'QR Tickets & Attendees', badge: data.tickets.length },
                { id: 'checkin', label: 'Check-in & Gates', badge: data.checkIns.length },
                { id: 'disputes', label: 'Disputes', badge: (data.disputes ?? []).length },
                { id: 'finance', label: 'Finance & Reports' },
                { id: 'activity', label: 'Activity', badge: data.auditLogs.length },
              ]}
            />

            {tab === 'overview' && (
              <div className="flex flex-col gap-5">
                <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <DetailKv label="Event Account" value={data.account?.loginIdentifier ?? '—'} mono />
                  <DetailKv label="Tickets Sold" value={formatNumber(data.ticketTypes.reduce((s, t) => s + t.sold, 0))} />
                  <DetailKv label="Verified Revenue" value={formatNaira(data.finance.grossSalesNgn)} />
                  <DetailKv label="Checked In" value={`${data.attendees.filter((a) => a.checkedIn).length} / ${data.attendees.length}`} />
                </dl>
                <Panel className="p-5">
                  <PanelHeader title="Workspace Setup Checklist" description={`${data.workspace?.ticketingProgressPct ?? 0}% complete`} className="px-0 pt-0" />
                  <ul className="mt-3 flex flex-col gap-2 text-xs">
                    {(data.workspace?.setupChecklist ?? []).map((item) => (
                      <li key={item.id} className="flex items-center justify-between rounded-xl border border-border bg-tonal/40 px-4 py-2.5">
                        <span>{item.label}</span>
                        <StatusPill tone={item.done ? 'success' : 'warning'}>{item.done ? 'Done' : 'Pending'}</StatusPill>
                      </li>
                    ))}
                  </ul>
                </Panel>
              </div>
            )}

            {tab === 'ticketing' && (
              <div className="grid gap-5 lg:grid-cols-2">
                <Panel className="p-5">
                  <PanelHeader title="Ticket Categories & Inventory" className="px-0 pt-0" />
                  <ul className="mt-3 flex flex-col gap-2 text-xs">
                    {data.ticketTypes.map((t) => (
                      <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-tonal/40 px-4 py-3">
                        <div>
                          <p className="font-semibold">{t.name}</p>
                          <p className="text-muted-foreground">{t.priceNgn === 0 ? 'Free' : formatNaira(t.priceNgn)} · max {t.perOrderLimit ?? 6}/order</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right tabular">
                            <p className="font-bold">{formatNumber(t.sold)} sold</p>
                            <p className="text-subtle">{t.reserved ?? 0} reserved · {Math.max(0, t.capacity - t.sold - (t.reserved ?? 0))} avail.</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleTierPublish(t.id, t.published === false)}
                            className="h-7 rounded-md border border-border bg-surface px-2 text-[11px] font-semibold hover:bg-tonal"
                          >
                            {t.published === false ? 'Publish' : 'Unpublish'}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <form onSubmit={createTier} className="mt-5 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                    <FormField label="Category name" required><input type="text" required value={tierForm.name} onChange={(e) => setTierForm({ ...tierForm, name: e.target.value })} placeholder="e.g. Early Bird" className={fieldInputClass} /></FormField>
                    <FormField label="Price (NGN, 0 = Free)"><input type="number" min={0} value={tierForm.priceNgn} onChange={(e) => setTierForm({ ...tierForm, priceNgn: Number(e.target.value) })} className={fieldInputClass} /></FormField>
                    <FormField label="Capacity"><input type="number" min={1} value={tierForm.capacity} onChange={(e) => setTierForm({ ...tierForm, capacity: Number(e.target.value) })} className={fieldInputClass} /></FormField>
                    <FormField label="Per-order limit"><input type="number" min={1} max={20} value={tierForm.perOrderLimit} onChange={(e) => setTierForm({ ...tierForm, perOrderLimit: Number(e.target.value) })} className={fieldInputClass} /></FormField>
                    <button type="submit" disabled={submitting} className="sm:col-span-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">
                      <Plus className="size-3.5" /> Add Ticket Category
                    </button>
                  </form>
                </Panel>

                <Panel className="p-5">
                  <PanelHeader title="Issue Ticket / Reserve Order" description="Free tickets issue signed QR credentials immediately; paid orders reserve inventory until Paystack verifies payment." className="px-0 pt-0" />
                  <form onSubmit={createOrder} className="mt-4 flex flex-col gap-3">
                    <FormField label="Ticket category" required>
                      <select value={orderForm.ticketTypeId} onChange={(e) => setOrderForm({ ...orderForm, ticketTypeId: e.target.value })} className={fieldInputClass}>
                        {data.ticketTypes.map((t) => (
                          <option key={t.id} value={t.id}>{t.name} ({t.priceNgn === 0 ? 'Free' : formatNaira(t.priceNgn)})</option>
                        ))}
                      </select>
                    </FormField>
                    <FormField label="Quantity"><input type="number" min={1} value={orderForm.quantity} onChange={(e) => setOrderForm({ ...orderForm, quantity: Number(e.target.value) })} className={fieldInputClass} /></FormField>
                    <FormField label="Customer name" required><input type="text" required value={orderForm.customerName} onChange={(e) => setOrderForm({ ...orderForm, customerName: e.target.value })} className={fieldInputClass} /></FormField>
                    <FormField label="Customer email" required><input type="email" required value={orderForm.customerEmail} onChange={(e) => setOrderForm({ ...orderForm, customerEmail: e.target.value })} className={fieldInputClass} /></FormField>
                    <button type="submit" disabled={submitting || !orderForm.ticketTypeId} className="h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime disabled:opacity-50">
                      Create Order
                    </button>
                  </form>
                </Panel>
              </div>
            )}

            {tab === 'orders' && (
              <Panel className="p-5">
                <PanelHeader title="Orders & Payments" className="px-0 pt-0" />
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[11px] uppercase tracking-wider text-subtle">
                        <th className="py-2 pr-3">Order Ref</th>
                        <th className="py-2 px-3">Customer</th>
                        <th className="py-2 px-3">Tier / Qty</th>
                        <th className="py-2 px-3 text-right">Total</th>
                        <th className="py-2 pl-3">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.orders.map((o) => (
                        <tr key={o.id} className="border-b border-border last:border-0">
                          <td className="py-2.5 pr-3 font-mono font-semibold">{o.reference}</td>
                          <td className="py-2.5 px-3">{o.customerName} ({o.customerEmail})</td>
                          <td className="py-2.5 px-3">{o.quantity}× {o.ticketTypeName}</td>
                          <td className="py-2.5 px-3 text-right tabular font-bold">{o.totalNgn === 0 ? 'Free' : formatNaira(o.totalNgn)}</td>
                          <td className="py-2.5 pl-3"><StatusPill tone={o.status === 'Successful' ? 'success' : 'warning'}>{o.status}</StatusPill></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            )}

            {tab === 'tickets' && (
              <Panel className="p-5">
                <PanelHeader
                  title="Issued Signed QR Tickets & Attendees"
                  description="Zero personal data is embedded in the QR payload."
                  className="px-0 pt-0"
                  actions={
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv(
                          `${data.event.eventCode}-attendees.csv`,
                          ['Name', 'Email', 'Ticket Code', 'Category', 'Checked In', 'Gate'],
                          data.attendees.map((a) => [a.name, a.email, a.ticketCode, a.ticketType, a.checkedIn ? 'Yes' : 'No', a.gateName ?? '—']),
                        )
                      }
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
                    >
                      <Download className="size-3.5" /> Export Attendees CSV
                    </button>
                  }
                />
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[11px] uppercase tracking-wider text-subtle">
                        <th className="py-2 pr-3">Ticket Code</th>
                        <th className="py-2 px-3">Holder</th>
                        <th className="py-2 px-3">Category</th>
                        <th className="py-2 px-3">Signed QR Payload</th>
                        <th className="py-2 pl-3">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.tickets.map((tk) => (
                        <tr key={tk.id} className="border-b border-border last:border-0">
                          <td className="py-2.5 pr-3 font-mono font-semibold">{tk.ticketCode}</td>
                          <td className="py-2.5 px-3">{tk.holderName}</td>
                          <td className="py-2.5 px-3">{tk.ticketTypeName}</td>
                          <td className="max-w-[240px] truncate py-2.5 px-3 font-mono text-[11px] text-subtle">{tk.qrPayload}</td>
                          <td className="py-2.5 pl-3"><StatusPill tone={tk.status === 'CheckedIn' ? 'success' : 'lime'}>{tk.status}</StatusPill></td>
                        </tr>
                      ))}
                      {data.tickets.length === 0 && (
                        <tr><td colSpan={5} className="py-6 text-center text-muted-foreground">Issue a free ticket or verify a paid order to generate signed QR credentials.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Panel>
            )}

            {tab === 'checkin' && (
              <div className="grid gap-5 lg:grid-cols-2">
                <Panel className="p-5">
                  <PanelHeader icon={QrCode} title="QR Validation & Check-in" description="Verifies HMAC signature, event ownership, validity, and blocks duplicate scans." className="px-0 pt-0" />
                  <form onSubmit={handleScan} className="mt-4 flex flex-col gap-3">
                    <FormField label="Gate">
                      <select value={scanGate} onChange={(e) => setScanGate(e.target.value)} className={fieldInputClass}>
                        <option value="Main Gate">Main Gate</option>
                        {data.gates.map((g) => <option key={g.id} value={g.name}>{g.name}</option>)}
                      </select>
                    </FormField>
                    <FormField label="Scan QR Payload or Ticket Code" required>
                      <input type="text" value={scanInput} onChange={(e) => setScanInput(e.target.value)} placeholder="PASS1.<eventId>.<ticketCode>.<sig>" className={fieldInputClass} />
                    </FormField>
                    <button type="submit" className="h-10 rounded-lg bg-lime text-xs font-semibold text-on-lime">
                      Validate &amp; Admit Ticket
                    </button>
                  </form>
                  {scanResult && (
                    <div className={`mt-4 flex items-start gap-2 rounded-xl border p-3 text-xs font-medium ${scanResult.ok ? 'border-success/30 bg-success/10 text-success' : 'border-error/30 bg-error/10 text-error'}`}>
                      {scanResult.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> : <XCircle className="mt-0.5 size-4 shrink-0" />}
                      <span>{scanResult.message}</span>
                    </div>
                  )}
                </Panel>

                <Panel className="p-5">
                  <PanelHeader title="Gates & Recent Admissions" className="px-0 pt-0" />
                  <form onSubmit={addGate} className="mt-3 flex gap-2">
                    <input type="text" value={gateForm.name} onChange={(e) => setGateForm({ ...gateForm, name: e.target.value })} placeholder="New gate name…" className={fieldInputClass} />
                    <button type="submit" className="h-9 shrink-0 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-tonal">Add Gate</button>
                  </form>
                  <ul className="mt-4 flex flex-col gap-2 text-xs">
                    {data.checkIns.map((c) => (
                      <li key={c.id} className="flex justify-between rounded-lg border border-border bg-tonal/40 px-3 py-2">
                        <span className="font-mono font-semibold">{c.ticketCode}</span>
                        <span className="text-muted-foreground">{c.gateName} · {new Date(c.checkedAt).toLocaleTimeString('en-GB', { timeZone: 'Africa/Lagos' })}</span>
                      </li>
                    ))}
                    {data.checkIns.length === 0 && <li className="text-muted-foreground">No check-ins recorded yet.</li>}
                  </ul>
                </Panel>
              </div>
            )}

            {tab === 'disputes' && (
              <div className="grid gap-5 lg:grid-cols-2">
                <Panel className="p-5">
                  <PanelHeader title="Record Complaint / Dispute" className="px-0 pt-0" />
                  <form onSubmit={createDispute} className="mt-4 flex flex-col gap-3">
                    <FormField label="Customer name" required><input type="text" required value={disputeForm.customerName} onChange={(e) => setDisputeForm({ ...disputeForm, customerName: e.target.value })} className={fieldInputClass} /></FormField>
                    <FormField label="Customer email"><input type="email" value={disputeForm.customerEmail} onChange={(e) => setDisputeForm({ ...disputeForm, customerEmail: e.target.value })} className={fieldInputClass} /></FormField>
                    <FormField label="Order reference (optional)"><input type="text" value={disputeForm.orderRef} onChange={(e) => setDisputeForm({ ...disputeForm, orderRef: e.target.value })} placeholder="PSS-..." className={fieldInputClass} /></FormField>
                    <FormField label="Subject" required><input type="text" required value={disputeForm.subject} onChange={(e) => setDisputeForm({ ...disputeForm, subject: e.target.value })} className={fieldInputClass} /></FormField>
                    <FormField label="Details / evidence"><textarea rows={2} value={disputeForm.description} onChange={(e) => setDisputeForm({ ...disputeForm, description: e.target.value })} className={fieldTextareaClass} /></FormField>
                    <button type="submit" className="h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">Open Dispute</button>
                  </form>
                </Panel>

                <Panel className="p-5">
                  <PanelHeader title={`Event Disputes (${(data.disputes ?? []).length})`} className="px-0 pt-0" />
                  <ul className="mt-3 flex flex-col gap-2.5 text-xs">
                    {(data.disputes ?? []).map((d) => (
                      <li key={d.id} className="rounded-xl border border-border bg-tonal/40 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-semibold">{d.reference}</span>
                          <select
                            value={d.status}
                            onChange={(e) => updateDisputeStatus(d.id, e.target.value)}
                            className="h-7 rounded-md border border-border bg-surface px-2 text-[11px] font-semibold"
                          >
                            <option>Open</option>
                            <option>Investigating</option>
                            <option>Resolved</option>
                            <option>Refunded</option>
                            <option>Closed</option>
                          </select>
                        </div>
                        <p className="mt-1 font-semibold text-foreground">{d.subject}</p>
                        <p className="text-muted-foreground">{d.customerName} {d.orderRef ? `· ${d.orderRef}` : ''}</p>
                        {d.handledByStaff && <p className="mt-1 text-[11px] text-subtle">Handled by: {d.handledByStaff}</p>}
                      </li>
                    ))}
                    {(data.disputes ?? []).length === 0 && <li className="text-muted-foreground">No disputes logged for this event.</li>}
                  </ul>
                </Panel>
              </div>
            )}

            {tab === 'finance' && (
              <div className="flex flex-col gap-4">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        `${data.event.eventCode}-finance.csv`,
                        ['Metric', 'Amount (NGN)'],
                        [
                          ['Gross Ticket Sales', data.finance.grossSalesNgn],
                          ['PASS Service Fees', data.finance.serviceFeesNgn],
                          ['Gateway Charges', data.finance.gatewayFeesNgn],
                          ['Refunds', data.finance.refundsNgn],
                          ['Net Event Revenue', data.finance.netRevenueNgn],
                          ['Already Settled', data.finance.settledNgn],
                          ['Pending Settlements', data.finance.pendingSettlementNgn],
                          ['Outstanding Payable', data.finance.outstandingPayableNgn],
                        ],
                      )
                    }
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime"
                  >
                    <Download className="size-3.5" /> Export Financial Report CSV
                  </button>
                </div>
                <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <DetailKv label="Gross Ticket Sales (Verified)" value={formatNaira(data.finance.grossSalesNgn)} />
                  <DetailKv label="PASS Service Fees" value={formatNaira(data.finance.serviceFeesNgn)} />
                  <DetailKv label="Gateway Charges" value={formatNaira(data.finance.gatewayFeesNgn)} />
                  <DetailKv label="Refunds Deducted" value={formatNaira(data.finance.refundsNgn)} />
                  <DetailKv label="Net Event Revenue" value={formatNaira(data.finance.netRevenueNgn)} />
                  <DetailKv label="Already Settled" value={formatNaira(data.finance.settledNgn)} />
                  <DetailKv label="Pending Settlements" value={formatNaira(data.finance.pendingSettlementNgn)} />
                  <DetailKv label="Outstanding Payable" value={formatNaira(data.finance.outstandingPayableNgn)} />
                </dl>
              </div>
            )}

            {tab === 'activity' && (
              <Panel className="p-5">
                <PanelHeader title="Event-Scoped Activity Log" className="px-0 pt-0" />
                <ul className="mt-3 flex flex-col gap-2 text-xs">
                  {data.auditLogs.map((l) => (
                    <li key={l.id} className="rounded-lg border border-border bg-tonal/40 px-3 py-2">
                      <strong>{l.action}</strong> — {l.actor}
                      {l.performedByStaff ? ` (Staff: ${l.performedByStaff})` : ''} ({new Date(l.timestamp).toLocaleString('en-GB', { timeZone: 'Africa/Lagos' })})
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </div>
        ) : null}
      </main>
    </div>
  )
}
