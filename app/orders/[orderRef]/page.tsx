'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import {
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  Printer,
  QrCode,
  XCircle,
} from 'lucide-react'
import { PassLogo } from '@/components/layout/pass-logo'
import { StatusPill } from '@/components/dashboard/panel'

interface OrderResponse {
  order: {
    reference: string
    status: string
    customerName: string
    customerEmail: string
    companyName?: string | null
    quantity: number
    ticketTypeName: string
    subtotalNgn: number
    serviceFeeNgn: number
    gatewayFeeNgn: number
    totalNgn: number
    expiresAt: string | null
    emailDeliveryStatus: string
    emailDeliveryReason: string | null
    createdAt: string
  }
  event: {
    name: string
    slug: string | null
    poster: string
    venue: string
    address: string
    city: string
    state: string
    startAt: string
    endAt: string
    timezone: string
  } | null
  tickets: Array<{
    id: string
    ticketCode: string
    qrPayload: string
    ticketTypeName: string
    holderName: string
    holderEmail: string
    status: string
    issuedAt: string
  }>
}

function formatNgn(amount: number) {
  return amount === 0 ? 'Free' : `₦${amount.toLocaleString('en-NG')}`
}

export default function OrderConfirmationPage() {
  const params = useParams<{ orderRef: string }>()
  const searchParams = useSearchParams()
  const orderRef = params?.orderRef ?? ''
  const shouldVerify = searchParams.get('verify') === '1'

  const [data, setData] = useState<OrderResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadOrder = useCallback(async () => {
    if (!orderRef) return
    try {
      const url = `/api/public/orders/${encodeURIComponent(orderRef)}${shouldVerify ? '?verify=1' : ''}`
      const res = await fetch(url, { cache: 'no-store' })
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        setError(json.error || 'Order not found.')
        setLoading(false)
        return
      }
      setData(await res.json())
      setError('')
    } catch {
      setError('Unable to load order details.')
    } finally {
      setLoading(false)
    }
  }, [orderRef, shouldVerify])

  useEffect(() => {
    loadOrder()
  }, [loadOrder])

  function downloadTicketJson(ticket: OrderResponse['tickets'][number]) {
    if (!data) return
    const text = [
      `PASS DIGITAL TICKET`,
      `Event: ${data.event?.name ?? ''}`,
      `Date: ${data.event ? new Date(data.event.startAt).toLocaleString() : ''}`,
      `Venue: ${data.event?.venue ?? ''}`,
      `Holder: ${ticket.holderName}`,
      `Category: ${ticket.ticketTypeName}`,
      `Ticket Reference: ${ticket.ticketCode}`,
      `Order Reference: ${data.order.reference}`,
      `Validation Code: ${ticket.qrPayload}`,
    ].join('\n')
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${ticket.ticketCode}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#F6F4EE]">
        <Loader2 className="size-6 animate-spin text-[#4D6300]" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F6F4EE] p-6 text-center">
        <PassLogo />
        <h1 className="mt-6 font-display text-2xl font-extrabold text-[#14171C]">Order Not Found</h1>
        <p className="mt-2 text-sm text-[#5A606B]">{error}</p>
      </div>
    )
  }

  const paid = data.order.status === 'Successful'
  const expired = data.order.status === 'Expired' || data.order.status === 'Failed'

  return (
    <div className="min-h-dvh bg-[#F6F4EE] text-[#14171C]">
      <header className="border-b border-[#DEDCD5] bg-white print:hidden">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <PassLogo subtitle="Tickets" />
          <div className="flex items-center gap-2">
            {paid && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C8F53C] px-4 text-xs font-bold text-[#14171C]"
              >
                <Printer className="size-3.5" /> Download / Print All (PDF)
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <section className="rounded-2xl border border-[#DEDCD5] bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              {paid ? (
                <CheckCircle2 className="mt-0.5 size-7 shrink-0 text-emerald-600" />
              ) : expired ? (
                <XCircle className="mt-0.5 size-7 shrink-0 text-red-600" />
              ) : (
                <Clock className="mt-0.5 size-7 shrink-0 text-amber-600" />
              )}
              <div>
                <p className="font-mono text-xs font-semibold text-[#5A606B]">{data.order.reference}</p>
                <h1 className="font-display text-2xl font-extrabold">
                  {paid
                    ? 'Order Confirmed — Your Tickets Are Ready'
                    : expired
                      ? `Order ${data.order.status}`
                      : 'Awaiting Payment Verification'}
                </h1>
                <p className="mt-1 text-xs text-[#5A606B]">
                  {data.order.customerName}
                  {data.order.companyName ? ` (${data.order.companyName})` : ''} · {data.order.customerEmail}
                </p>
              </div>
            </div>
            <StatusPill tone={paid ? 'success' : expired ? 'error' : 'warning'}>
              {data.order.status}
            </StatusPill>
          </div>

          <dl className="mt-5 grid gap-3 border-t border-[#DEDCD5] pt-4 text-xs sm:grid-cols-4">
            <div><dt className="text-[#8A8F98]">Category</dt><dd className="mt-0.5 font-semibold">{data.order.ticketTypeName}</dd></div>
            <div><dt className="text-[#8A8F98]">Quantity</dt><dd className="mt-0.5 font-semibold tabular">{data.order.quantity}</dd></div>
            <div><dt className="text-[#8A8F98]">Total</dt><dd className="mt-0.5 font-bold tabular">{formatNgn(data.order.totalNgn)}</dd></div>
            <div><dt className="text-[#8A8F98]">Email Delivery</dt><dd className="mt-0.5 font-semibold">{data.order.emailDeliveryStatus}</dd></div>
          </dl>

          {!paid && !expired && data.order.expiresAt && (
            <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
              Inventory is temporarily reserved until{' '}
              <strong>{new Date(data.order.expiresAt).toLocaleTimeString()}</strong>. Tickets are issued only after verified payment confirmation.
            </p>
          )}
        </section>

        {paid && data.tickets.length > 0 && (
          <section className="mt-6 flex flex-col gap-4">
            <h2 className="font-display text-lg font-extrabold print:hidden">
              Issued Digital Tickets ({data.tickets.length})
            </h2>
            {data.tickets.map((t) => (
              <article
                key={t.id}
                className="break-inside-avoid rounded-2xl border border-[#DEDCD5] bg-white p-5 sm:flex sm:items-center sm:justify-between sm:gap-6"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-[#C8F53C] px-2 py-0.5 text-[10px] font-bold uppercase text-[#14171C]">
                      {t.ticketTypeName}
                    </span>
                    <StatusPill tone="success">{t.status === 'Issued' ? 'Valid' : t.status}</StatusPill>
                  </div>
                  <h3 className="mt-2 font-display text-xl font-extrabold text-[#14171C]">
                    {data.event?.name}
                  </h3>
                  <p className="mt-1 text-xs text-[#5A606B]">
                    {data.event ? new Date(data.event.startAt).toLocaleString() : ''} · {data.event?.venue}
                  </p>
                  <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                    <div><span className="text-[#8A8F98]">Holder: </span><strong>{t.holderName || 'Attendee details not provided.'}</strong></div>
                    <div><span className="text-[#8A8F98]">Ref: </span><strong className="font-mono">{t.ticketCode}</strong></div>
                  </div>
                </div>

                <div className="mt-4 flex shrink-0 flex-col items-center gap-2 rounded-xl border border-[#DEDCD5] bg-[#F6F4EE] p-4 sm:mt-0">
                  <QrCode className="size-16 text-[#14171C]" strokeWidth={1.5} />
                  <p className="max-w-[170px] break-all text-center font-mono text-[9.5px] font-semibold text-[#2A2F37]">
                    {t.qrPayload}
                  </p>
                  <button
                    type="button"
                    onClick={() => downloadTicketJson(t)}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-[#DEDCD5] bg-white px-2.5 text-[11px] font-semibold print:hidden"
                  >
                    <Download className="size-3" /> Save Pass
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}

        {data.event?.slug && (
          <div className="mt-6 text-center print:hidden">
            <Link
              href={`/events/${data.event.slug}`}
              className="text-xs font-semibold text-[#4D6300] hover:underline"
            >
              ← Back to {data.event.name}
            </Link>
          </div>
        )}
      </main>
    </div>
  )
}
