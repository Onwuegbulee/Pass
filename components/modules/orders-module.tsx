'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Eye,
  Mail,
  MoreHorizontal,
  ReceiptText,
  RotateCcw,
  Ticket,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { usePassOps } from '@/components/providers/pass-ops-provider'
import { Panel, PanelHeader, StatusPill, type StatusTone } from '@/components/dashboard/panel'
import {
  DataTablePagination,
  DetailKv,
  EmptyState,
  FilterSelect,
  KpiGrid,
  OpsPageHeader,
  SearchField,
  SectionTabs,
  fieldInputClass,
} from '@/components/ops/ops-primitives'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { downloadCsv } from '@/lib/export'
import { formatNaira, formatNumber } from '@/lib/format'
import type { OrderRecord, PaymentState, PaymentTransactionRecord } from '@/lib/ops-types'

const PAGE_SIZE = 7
const PAYMENT_STATES: PaymentState[] = [
  'Initiated',
  'Pending',
  'Successful',
  'Failed',
  'Abandoned',
  'Reversed',
  'Refunded',
  'Partially Refunded',
  'Disputed',
]

function payTone(status: PaymentState): StatusTone {
  switch (status) {
    case 'Successful':
      return 'success'
    case 'Pending':
    case 'Initiated':
      return 'warning'
    case 'Failed':
    case 'Disputed':
      return 'error'
    case 'Abandoned':
    case 'Reversed':
    case 'Refunded':
    case 'Partially Refunded':
      return 'neutral'
  }
}

export function OrdersModule() {
  const router = useRouter()
  const {
    orders,
    setOrders,
    paymentTransactions,
    tickets,
    events,
    organisers,
    setRefunds,
    appendAuditLog,
    intent,
    setIntent,
    clearIntent,
  } = usePassOps()

  const [viewTab, setViewTab] = useState<'orders' | 'transactions'>('orders')
  const [query, setQuery] = useState('')
  const [eventFilter, setEventFilter] = useState('All')
  const [organiserFilter, setOrganiserFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [dateFilter, setDateFilter] = useState('')
  const [page, setPage] = useState(0)

  const [selectedOrderRef, setSelectedOrderRef] = useState<string | null>(null)
  const [selectedTxn, setSelectedTxn] = useState<PaymentTransactionRecord | null>(null)
  const [noteInput, setNoteInput] = useState('')
  const [refundTarget, setRefundTarget] = useState<OrderRecord | null>(null)

  useEffect(() => {
    if (intent.orderRef) {
      setSelectedOrderRef(intent.orderRef)
      clearIntent()
    } else if (intent.organiserId) {
      setOrganiserFilter(intent.organiserId)
      clearIntent()
    }
  }, [intent, clearIntent])

  const selectedOrder = useMemo(
    () => orders.find((o) => o.reference === selectedOrderRef) ?? null,
    [orders, selectedOrderRef],
  )

  const kpis = useMemo(() => {
    const successful = orders.filter((o) => o.paymentStatus === 'Successful')
    const pending = orders.filter((o) => o.paymentStatus === 'Pending' || o.paymentStatus === 'Initiated')
    const failed = orders.filter((o) => o.paymentStatus === 'Failed')
    const abandoned = orders.filter((o) => o.paymentStatus === 'Abandoned')
    const totalValue = orders.reduce((s, o) => s + o.totalAmount, 0)
    const successValue = successful.reduce((s, o) => s + o.totalAmount, 0)
    const refundedValue = orders
      .filter((o) => o.paymentStatus === 'Refunded' || o.paymentStatus === 'Partially Refunded')
      .reduce((s, o) => s + o.totalAmount, 0)

    return [
      { id: 'total', label: 'Total orders', value: formatNumber(orders.length), icon: ReceiptText },
      { id: 'succ', label: 'Successful', value: formatNumber(successful.length), accent: 'success' as const, icon: CheckCircle2 },
      { id: 'pend', label: 'Pending', value: formatNumber(pending.length), accent: 'warning' as const, icon: Clock },
      { id: 'fail', label: 'Failed', value: formatNumber(failed.length), accent: 'error' as const, icon: XCircle },
      { id: 'aban', label: 'Abandoned', value: formatNumber(abandoned.length), icon: AlertTriangle },
      { id: 'tval', label: 'Total order value', value: formatNaira(totalValue), icon: CreditCard },
      { id: 'sval', label: 'Successful value', value: formatNaira(successValue), accent: 'lime' as const, icon: CheckCircle2 },
      { id: 'rval', label: 'Refunded value', value: formatNaira(refundedValue), icon: RotateCcw },
    ]
  }, [orders])

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase()
    return orders.filter((o) => {
      if (eventFilter !== 'All' && o.eventId !== eventFilter) return false
      if (organiserFilter !== 'All' && o.organiserId !== organiserFilter) return false
      if (statusFilter !== 'All' && o.paymentStatus !== statusFilter) return false
      if (dateFilter && !o.orderDate.toLowerCase().includes(dateFilter.toLowerCase())) return false
      if (!q) return true
      return (
        o.reference.toLowerCase().includes(q) ||
        o.buyerName.toLowerCase().includes(q) ||
        o.buyerEmail.toLowerCase().includes(q) ||
        o.eventTitle.toLowerCase().includes(q) ||
        o.providerReference.toLowerCase().includes(q)
      )
    })
  }, [orders, query, eventFilter, organiserFilter, statusFilter, dateFilter])

  const filteredTxns = useMemo(() => {
    const q = query.trim().toLowerCase()
    return paymentTransactions.filter((t) => {
      if (statusFilter !== 'All' && t.status !== statusFilter) return false
      if (!q) return true
      return (
        t.transactionRef.toLowerCase().includes(q) ||
        t.orderReference.toLowerCase().includes(q) ||
        t.providerRef.toLowerCase().includes(q) ||
        t.eventTitle.toLowerCase().includes(q)
      )
    })
  }, [paymentTransactions, query, statusFilter])

  const activeTotal = viewTab === 'orders' ? filteredOrders.length : filteredTxns.length
  const pagedOrders = filteredOrders.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)
  const pagedTxns = filteredTxns.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)

  function exportOrdersCsv() {
    downloadCsv(
      'pass-orders-export.csv',
      ['Order Reference', 'Buyer Name', 'Buyer Email', 'Event', 'Organiser', 'Qty', 'Category', 'Amount (NGN)', 'Method', 'Payment Status', 'Issuance Status', 'Date'],
      filteredOrders.map((o) => [
        o.reference,
        o.buyerName,
        o.buyerEmail,
        o.eventTitle,
        o.organiserName,
        o.ticketQuantity,
        o.ticketCategory,
        o.totalAmount,
        o.paymentMethod,
        o.paymentStatus,
        o.issuanceStatus,
        o.orderDate,
      ]),
    )
    toast.success(`Exported ${filteredOrders.length} orders to CSV`)
  }

  function addOrderNote(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedOrder || !noteInput.trim()) return
    const body = noteInput.trim()
    setOrders((prev) =>
      prev.map((o) =>
        o.reference === selectedOrder.reference
          ? {
              ...o,
              notes: [{ id: `on-${Date.now()}`, author: 'Daniel Onwuegbule', createdAt: 'Just now', body }, ...o.notes],
            }
          : o,
      ),
    )
    setNoteInput('')
    toast.success('Internal order note saved')
  }

  function initiateRefundRequest(reason?: string) {
    if (!refundTarget) return
    setRefunds((prev) => [
      {
        reference: `RFD-2026-${307 + prev.length}`,
        orderReference: refundTarget.reference,
        eventTitle: refundTarget.eventTitle,
        buyerName: refundTarget.buyerName,
        amount: refundTarget.totalAmount,
        reason: reason ?? 'Refund requested via Orders desk',
        requestDate: 'Just now',
        approvalStatus: 'Pending Review',
        processingStatus: 'Pending',
        history: [{ date: 'Just now', actor: 'Daniel Onwuegbule', note: 'Refund request logged for Finance review (no live transfer simulated).' }],
      },
      ...prev,
    ])
    appendAuditLog({
      actor: 'Daniel Onwuegbule',
      role: 'Operations Manager',
      action: 'Initiated refund request workflow',
      actionType: 'Financial',
      module: 'Orders',
      relatedRecord: refundTarget.reference,
      relatedEvent: refundTarget.eventTitle,
      ipOrDevice: 'PASS Ops Web',
      outcome: 'Success',
      context: `Queued ${formatNaira(refundTarget.totalAmount)} refund request for Finance review. Reason: ${reason ?? 'N/A'}`,
    })
    toast.success('Refund request queued for Finance review', {
      description: `${refundTarget.reference} · Demo workflow logged (no payment processed).`,
    })
  }

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-6 md:px-6 md:py-8 xl:px-8">
      <OpsPageHeader
        eyebrow="Ticketing · Commerce & Settlement"
        title="Orders & Transactions"
        description="Inspect ticket purchase orders separately from underlying payment gateway transactions and issuance states."
        actions={
          <button
            type="button"
            onClick={exportOrdersCsv}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-[13px] font-semibold hover:bg-tonal"
          >
            <Download className="size-4" />
            Export orders
          </button>
        }
      />

      <KpiGrid items={kpis} columns={8} />

      <Panel>
        <div className="px-5 pt-2">
          <SectionTabs
            value={viewTab}
            onChange={(t) => {
              setViewTab(t)
              setPage(0)
            }}
            tabs={[
              { id: 'orders', label: 'Orders', badge: orders.length },
              { id: 'transactions', label: 'Payment Transactions', badge: paymentTransactions.length },
            ]}
          />
        </div>

        <PanelHeader
          icon={viewTab === 'orders' ? ReceiptText : CreditCard}
          title={viewTab === 'orders' ? 'Order Ledger' : 'Payment Gateway Transactions'}
          description={
            viewTab === 'orders'
              ? 'An order represents a buyer checkout containing one or more ticket credentials.'
              : 'Gateway-level payment attempts, references, and settlement states.'
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SearchField
                value={query}
                onChange={(v) => {
                  setQuery(v)
                  setPage(0)
                }}
                placeholder="Order ref, buyer, provider ref…"
                className="w-56"
              />
              {viewTab === 'orders' && (
                <>
                  <FilterSelect
                    label="Event"
                    value={eventFilter}
                    onChange={(v) => {
                      setEventFilter(v)
                      setPage(0)
                    }}
                    options={[
                      { value: 'All', label: 'All events' },
                      ...events.map((e) => ({ value: e.id, label: e.title })),
                    ]}
                  />
                  <FilterSelect
                    label="Organiser"
                    value={organiserFilter}
                    onChange={(v) => {
                      setOrganiserFilter(v)
                      setPage(0)
                    }}
                    options={[
                      { value: 'All', label: 'All organisers' },
                      ...organisers.map((o) => ({ value: o.id, label: o.name })),
                    ]}
                  />
                  <input
                    type="text"
                    aria-label="Filter by date"
                    value={dateFilter}
                    onChange={(e) => {
                      setDateFilter(e.target.value)
                      setPage(0)
                    }}
                    placeholder="Date e.g. 23 Dec"
                    className="h-9 w-32 rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground outline-none focus:border-brand/60"
                  />
                </>
              )}
              <FilterSelect
                label="Payment status"
                value={statusFilter}
                onChange={(v) => {
                  setStatusFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All statuses' },
                  ...PAYMENT_STATES.map((s) => ({ value: s, label: s })),
                ]}
              />
            </div>
          }
        />

        <div className="mt-4 overflow-x-auto">
          {viewTab === 'orders' ? (
            pagedOrders.length === 0 ? (
              <EmptyState icon={ReceiptText} title="No orders match your filters" description="Reset search or status filters to view all orders." />
            ) : (
              <table className="w-full min-w-[1120px] text-left text-[13px]">
                <thead>
                  <tr className="border-y border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                    <th className="px-5 py-2.5 font-medium">Order Ref</th>
                    <th className="px-3 py-2.5 font-medium">Buyer</th>
                    <th className="px-3 py-2.5 font-medium">Event & Organiser</th>
                    <th className="px-3 py-2.5 text-right font-medium">Qty</th>
                    <th className="px-3 py-2.5 font-medium">Category</th>
                    <th className="px-3 py-2.5 text-right font-medium">Amount</th>
                    <th className="px-3 py-2.5 font-medium">Method</th>
                    <th className="px-3 py-2.5 font-medium">Payment</th>
                    <th className="px-3 py-2.5 font-medium">Issuance</th>
                    <th className="px-3 py-2.5 font-medium">Date</th>
                    <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedOrders.map((o) => (
                    <tr
                      key={o.reference}
                      onClick={() => setSelectedOrderRef(o.reference)}
                      className="cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-tonal"
                    >
                      <td className="px-5 py-3 font-mono text-xs text-foreground">{o.reference}</td>
                      <td className="px-3 py-3">
                        <span className="block font-medium">{o.buyerName}</span>
                        <span className="block text-xs text-muted-foreground">{o.buyerEmail}</span>
                      </td>
                      <td className="px-3 py-3">
                        <span className="block max-w-[200px] truncate text-foreground">{o.eventTitle}</span>
                        <span className="block text-xs text-subtle">{o.organiserName}</span>
                      </td>
                      <td className="px-3 py-3 text-right font-display font-bold tabular">{o.ticketQuantity}</td>
                      <td className="px-3 py-3 text-muted-foreground">{o.ticketCategory}</td>
                      <td className="px-3 py-3 text-right font-display font-bold tabular">
                        {o.totalAmount === 0 ? 'Free' : formatNaira(o.totalAmount)}
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">{o.paymentMethod}</td>
                      <td className="px-3 py-3">
                        <StatusPill tone={payTone(o.paymentStatus)} dot>{o.paymentStatus}</StatusPill>
                      </td>
                      <td className="px-3 py-3">
                        <StatusPill tone={o.issuanceStatus === 'Issued' ? 'lime' : 'neutral'}>
                          {o.issuanceStatus}
                        </StatusPill>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-xs text-subtle">{o.orderDate}</td>
                      <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:bg-tonal hover:text-foreground">
                            <MoreHorizontal className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-56">
                            <DropdownMenuItem onClick={() => setSelectedOrderRef(o.reference)}>
                              <Eye /> View order details
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setIntent({ orderRef: o.reference })
                                router.push('/tickets')
                              }}
                            >
                              <Ticket /> View associated tickets
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                const tx = paymentTransactions.find((t) => t.orderReference === o.reference)
                                if (tx) setSelectedTxn(tx)
                                else toast.info('No gateway transaction for free order')
                              }}
                            >
                              <CreditCard /> View payment details
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => toast.success('Confirmation re-queued', { description: `Sent to ${o.buyerEmail}` })}
                            >
                              <Mail /> Resend order confirmation
                            </DropdownMenuItem>
                            {o.paymentStatus === 'Successful' && o.totalAmount > 0 && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem variant="destructive" onClick={() => setRefundTarget(o)}>
                                  <RotateCcw /> Initiate refund request
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : (
            <table className="w-full min-w-[960px] text-left text-[13px]">
              <thead>
                <tr className="border-y border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                  <th className="px-5 py-2.5 font-medium">Transaction Ref</th>
                  <th className="px-3 py-2.5 font-medium">Order Ref</th>
                  <th className="px-3 py-2.5 font-medium">Event</th>
                  <th className="px-3 py-2.5 font-medium">Provider</th>
                  <th className="px-3 py-2.5 font-medium">Method</th>
                  <th className="px-3 py-2.5 text-right font-medium">Amount</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-3 py-2.5 font-medium">Provider Ref</th>
                  <th className="px-5 py-2.5 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {pagedTxns.map((tx) => (
                  <tr
                    key={tx.transactionRef}
                    onClick={() => setSelectedTxn(tx)}
                    className="cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-tonal"
                  >
                    <td className="px-5 py-3 font-mono text-xs text-foreground">{tx.transactionRef}</td>
                    <td className="px-3 py-3 font-mono text-xs text-brand-ink">{tx.orderReference}</td>
                    <td className="px-3 py-3 text-muted-foreground">{tx.eventTitle}</td>
                    <td className="px-3 py-3">{tx.provider}</td>
                    <td className="px-3 py-3 text-muted-foreground">{tx.method}</td>
                    <td className="px-3 py-3 text-right font-display font-bold tabular">
                      {tx.amount === 0 ? 'Free' : formatNaira(tx.amount)}
                    </td>
                    <td className="px-3 py-3">
                      <StatusPill tone={payTone(tx.status)} dot>{tx.status}</StatusPill>
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-subtle">{tx.providerRef}</td>
                    <td className="px-5 py-3 text-xs text-muted-foreground">{tx.timestamp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <DataTablePagination page={page} pageSize={PAGE_SIZE} total={activeTotal} onPageChange={setPage} />
      </Panel>

      {/* Order Details Drawer */}
      <Dialog open={!!selectedOrder} onOpenChange={(o) => !o && setSelectedOrderRef(null)}>
        <DialogContent variant="drawer">
          {selectedOrder && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-subtle">{selectedOrder.reference}</span>
                  <StatusPill tone={payTone(selectedOrder.paymentStatus)} dot>
                    Payment: {selectedOrder.paymentStatus}
                  </StatusPill>
                  <StatusPill tone={selectedOrder.issuanceStatus === 'Issued' ? 'lime' : 'neutral'}>
                    Tickets: {selectedOrder.issuanceStatus}
                  </StatusPill>
                </div>
                <DialogTitle className="mt-2">{selectedOrder.buyerName}</DialogTitle>
                <DialogDescription>
                  {selectedOrder.eventTitle} · {selectedOrder.orderDate}
                </DialogDescription>
              </DialogHeader>

              <DialogBody className="flex flex-col gap-5">
                <dl className="grid gap-3 sm:grid-cols-2">
                  <DetailKv label="Buyer Email" value={selectedOrder.buyerEmail} />
                  <DetailKv label="Buyer Phone" value={selectedOrder.buyerPhone} />
                  <DetailKv label="Organiser" value={selectedOrder.organiserName} />
                  <DetailKv label="Tickets Purchased" value={`${selectedOrder.ticketQuantity} × ${selectedOrder.ticketCategory}`} />
                  <DetailKv label="Payment Provider & Method" value={`${selectedOrder.paymentProvider} · ${selectedOrder.paymentMethod}`} />
                  <DetailKv label="Provider Reference" value={selectedOrder.providerReference} mono />
                </dl>

                <div className="rounded-xl border border-border bg-tonal/50 p-4">
                  <p className="font-display text-sm font-bold">Order Financial Breakdown</p>
                  <dl className="mt-3 flex flex-col gap-1.5 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Ticket subtotal</dt>
                      <dd className="tabular">{formatNaira(selectedOrder.subtotal)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Buyer service fee</dt>
                      <dd className="tabular">{formatNaira(selectedOrder.serviceFee)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">Payment gateway fee</dt>
                      <dd className="tabular">{formatNaira(selectedOrder.gatewayFee)}</dd>
                    </div>
                    <div className="mt-1.5 flex justify-between border-t border-border pt-2 font-display text-sm font-bold">
                      <dt>Total Charged</dt>
                      <dd className="tabular">{selectedOrder.totalAmount === 0 ? 'Free' : formatNaira(selectedOrder.totalAmount)}</dd>
                    </div>
                  </dl>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <p className="font-display text-sm font-bold">Associated Tickets</p>
                    <button
                      type="button"
                      onClick={() => {
                        setIntent({ orderRef: selectedOrder.reference })
                        setSelectedOrderRef(null)
                        router.push('/tickets')
                      }}
                      className="text-xs font-semibold text-brand-ink hover:underline"
                    >
                      Open in Tickets →
                    </button>
                  </div>
                  <ul className="mt-2 flex flex-col gap-2">
                    {tickets
                      .filter((t) => t.orderReference === selectedOrder.reference)
                      .map((t) => (
                        <li key={t.reference} className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5 text-xs">
                          <div>
                            <span className="font-mono font-semibold text-foreground">{t.reference}</span>
                            <span className="ml-2 text-muted-foreground">{t.holderName}</span>
                          </div>
                          <StatusPill tone="neutral">{t.status}</StatusPill>
                        </li>
                      ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-border p-4">
                  <p className="font-display text-sm font-bold">Transaction & Audit Timeline</p>
                  <ol className="mt-2.5 flex flex-col gap-2">
                    {selectedOrder.timeline.map((step, i) => (
                      <li key={i} className="flex items-center justify-between text-xs">
                        <span className="text-foreground">{step.label}</span>
                        <span className="text-subtle tabular">{step.time}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="rounded-xl border border-border p-4">
                  <p className="font-display text-sm font-bold">Internal Notes</p>
                  <form onSubmit={addOrderNote} className="mt-2.5 flex gap-2">
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Add internal note on order or settlement…"
                      className={fieldInputClass}
                    />
                    <button type="submit" className="h-9 shrink-0 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime">
                      Add note
                    </button>
                  </form>
                  <ul className="mt-2.5 flex flex-col gap-1.5">
                    {selectedOrder.notes.map((n) => (
                      <li key={n.id} className="rounded-lg bg-tonal px-3 py-2 text-xs">
                        {n.body} <span className="text-subtle">· {n.author} ({n.createdAt})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </DialogBody>

              <DialogFooter className="justify-between">
                <button
                  type="button"
                  onClick={() => toast.success('Order confirmation re-sent', { description: selectedOrder.buyerEmail })}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
                >
                  <Mail className="size-3.5" /> Resend confirmation
                </button>
                {selectedOrder.paymentStatus === 'Successful' && selectedOrder.totalAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => setRefundTarget(selectedOrder)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-error/40 bg-error/10 px-3.5 text-xs font-semibold text-error hover:bg-error/20"
                  >
                    <RotateCcw className="size-3.5" /> Initiate refund request
                  </button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Gateway Transaction Inspection Modal */}
      <Dialog open={!!selectedTxn} onOpenChange={(o) => !o && setSelectedTxn(null)}>
        <DialogContent className="max-w-lg">
          {selectedTxn && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-subtle">{selectedTxn.transactionRef}</span>
                  <StatusPill tone={payTone(selectedTxn.status)} dot>{selectedTxn.status}</StatusPill>
                </div>
                <DialogTitle className="mt-2">Payment Gateway Details</DialogTitle>
                <DialogDescription>{selectedTxn.eventTitle}</DialogDescription>
              </DialogHeader>
              <DialogBody>
                <dl className="grid gap-3 sm:grid-cols-2">
                  <DetailKv label="Order Reference" value={selectedTxn.orderReference} mono />
                  <DetailKv label="Provider" value={selectedTxn.provider} />
                  <DetailKv label="Payment Method" value={selectedTxn.method} />
                  <DetailKv label="Amount" value={selectedTxn.amount === 0 ? 'Free' : formatNaira(selectedTxn.amount)} />
                  <DetailKv label="Provider Reference" value={selectedTxn.providerRef} mono />
                  <DetailKv label="Timestamp" value={selectedTxn.timestamp} />
                </dl>
              </DialogBody>
              <DialogFooter>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrderRef(selectedTxn.orderReference)
                    setSelectedTxn(null)
                  }}
                  className="h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime hover:bg-lime/85"
                >
                  Open Associated Order
                </button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!refundTarget}
        onOpenChange={(o) => !o && setRefundTarget(null)}
        title={`Initiate refund request for ${refundTarget?.reference ?? ''}?`}
        description="This creates a refund review request in Finance without processing an automated live payout."
        tone="warning"
        confirmLabel="Submit Refund Request"
        requireReason
        onConfirm={initiateRefundRequest}
      />
    </div>
  )
}
