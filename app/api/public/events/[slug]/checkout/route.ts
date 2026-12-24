import { NextResponse, type NextRequest } from 'next/server'
import type { CheckoutAttendeeInput } from '@/lib/command-types'
import { sendPassEmail } from '@/lib/server/email'
import { initializePaystackPayment } from '@/lib/server/paystack'
import { checkRateLimit } from '@/lib/server/rate-limit'
import { withDbTransaction } from '@/lib/server/store'
import { createOrderAndReserveInDb } from '@/lib/server/ticketing-engine'

/**
 * Public guest checkout endpoint.
 * Prices, fees, and inventory availability are ALWAYS calculated server-side.
 * Never trusts frontend totals or simulates payment success.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1'
  const rl = checkRateLimit(`checkout:${ip}`, 20, 10 * 60 * 1000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many checkout requests. Please wait ${rl.retryAfterSeconds} seconds.` },
      { status: 429 },
    )
  }

  const { slug } = await context.params
  const body = await req.json()
  const ticketTypeId = String(body?.ticketTypeId ?? '').trim()
  const quantity = Math.floor(Number(body?.quantity ?? 1))
  const customerName = String(body?.customerName ?? '').trim()
  const customerEmail = String(body?.customerEmail ?? '').trim().toLowerCase()
  const customerPhone = String(body?.customerPhone ?? '').trim()
  const companyName = String(body?.companyName ?? '').trim() || undefined
  const companyEmail = String(body?.companyEmail ?? '').trim().toLowerCase() || undefined
  const companyPhone = String(body?.companyPhone ?? '').trim() || undefined
  const companyAddress = String(body?.companyAddress ?? '').trim() || undefined
  const rawAttendees: CheckoutAttendeeInput[] = Array.isArray(body?.attendees) ? body.attendees : []

  if (!ticketTypeId || !customerName || !customerEmail.includes('@') || !customerPhone) {
    return NextResponse.json(
      { error: 'Please select a ticket category and provide your full name, valid email, and phone number.' },
      { status: 400 },
    )
  }

  if (!Number.isFinite(quantity) || quantity < 1 || quantity > 50) {
    return NextResponse.json(
      { error: 'Quantity must be between 1 and 50 tickets per order.' },
      { status: 400 },
    )
  }

  // Keep optional attendee info strictly as supplied (do NOT duplicate purchaser info onto unassigned tickets)
  const attendees: CheckoutAttendeeInput[] = Array.from({ length: quantity }, (_, i) => {
    const a = rawAttendees[i]
    return {
      ticketTypeId,
      fullName: String(a?.fullName ?? '').trim(),
      email: String(a?.email ?? '').trim().toLowerCase(),
      phone: String(a?.phone ?? '').trim(),
    }
  })

  const created = await withDbTransaction((db) => {
    const event = db.events.find((e) => e.slug?.toLowerCase() === slug.toLowerCase())
    if (!event) return { ok: false as const, status: 404, error: 'Event not found.' }

    if (event.publicationStatus !== 'SALES_OPEN') {
      return {
        ok: false as const,
        status: 400,
        error: `Ticket sales are not currently open for this event (status: ${event.publicationStatus ?? 'DRAFT'}).`,
      }
    }

    return {
      ...createOrderAndReserveInDb(db, {
        eventId: event.id,
        ticketTypeId,
        quantity,
        customerName,
        customerEmail,
        customerPhone,
        companyName,
        companyEmail,
        companyPhone,
        companyAddress,
        attendees,
        allowBulkUpTo50: true,
      }),
      eventName: event.name,
    }
  })

  if (!created.ok) {
    return NextResponse.json({ error: created.error }, { status: created.status })
  }

  const orderUrl = `${req.nextUrl.origin}/orders/${encodeURIComponent(created.order.reference)}`

  // Free ticket orders are confirmed immediately without Paystack
  if (!created.requiresPayment) {
    const emailRes = await sendPassEmail({
      to: created.order.customerEmail,
      subject: `Your PASS Tickets — ${created.eventName} (${created.order.reference})`,
      text: `Your free registration ${created.order.reference} is confirmed. Download your tickets here: ${orderUrl}`,
      html: `<p>Hi ${created.order.customerName},</p><p>Your free registration <strong>${created.order.reference}</strong> for <strong>${created.eventName}</strong> is confirmed.</p><p><a href="${orderUrl}">View &amp; download your tickets</a></p>`,
    })
    await withDbTransaction((db) => {
      const target = db.orders.find((o) => o.reference === created.order.reference)
      if (target) {
        target.emailDeliveryStatus = emailRes.sent
          ? 'Sent'
          : emailRes.provider === 'unconfigured'
            ? 'Unconfigured'
            : 'Failed'
        target.emailDeliveryReason = emailRes.reason
      }
    })
    return NextResponse.json(
      {
        ok: true,
        requiresPayment: false,
        orderRef: created.order.reference,
        redirectTo: `/orders/${encodeURIComponent(created.order.reference)}`,
        emailDelivery: emailRes,
      },
      { status: 201 },
    )
  }

  // Paid order: initialize Paystack checkout strictly on the backend
  const callbackUrl = `${req.nextUrl.origin}/orders/${encodeURIComponent(created.order.reference)}?verify=1`
  const init = await initializePaystackPayment({
    email: created.order.customerEmail,
    amountNgn: created.order.totalNgn,
    reference: created.order.reference,
    callbackUrl,
    metadata: {
      eventId: created.order.eventId,
      orderRef: created.order.reference,
      slug,
    },
  })

  if (!init.ok) {
    return NextResponse.json(
      {
        ok: false,
        orderRef: created.order.reference,
        configured: init.configured,
        error: init.configured
          ? init.error
          : 'Order created and inventory reserved for 15 minutes, but online payment is unavailable because PAYSTACK_SECRET_KEY is not configured.',
        redirectTo: `/orders/${encodeURIComponent(created.order.reference)}`,
      },
      { status: init.configured ? 502 : 503 },
    )
  }

  return NextResponse.json(
    {
      ok: true,
      requiresPayment: true,
      orderRef: created.order.reference,
      authorizationUrl: init.authorizationUrl,
      expiresAt: created.order.expiresAt,
    },
    { status: 201 },
  )
}
