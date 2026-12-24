import { NextResponse, type NextRequest } from 'next/server'
import { sendPassEmail } from '@/lib/server/email'
import { verifyPaystackTransaction } from '@/lib/server/paystack'
import { releaseExpiredReservationsInDb } from '@/lib/server/publishing'
import { withDbTransaction } from '@/lib/server/store'
import { confirmPaymentAndIssueInDb } from '@/lib/server/ticketing-engine'

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ orderRef: string }> },
) {
  const { orderRef } = await context.params
  const shouldVerify = req.nextUrl.searchParams.get('verify') === '1'

  if (shouldVerify) {
    const verified = await verifyPaystackTransaction(orderRef)
    if (verified.ok && verified.status === 'success') {
      const confirmed = await withDbTransaction((db) =>
        confirmPaymentAndIssueInDb(db, {
          orderRef,
          providerRef: verified.providerRef,
          amountNgn: verified.amountNgn,
          channel: verified.channel,
          webhookEventKey: `callback:${orderRef}:${verified.providerRef}`,
        }),
      )
      if (confirmed.ok && !confirmed.idempotent) {
        const orderUrl = `${req.nextUrl.origin}/orders/${encodeURIComponent(orderRef)}`
        const emailRes = await sendPassEmail({
          to: confirmed.order.customerEmail,
          subject: `Your PASS Tickets (${orderRef})`,
          text: `Payment confirmed for order ${orderRef}. View and download your tickets: ${orderUrl}`,
          html: `<p>Hi ${confirmed.order.customerName},</p><p>Your payment for order <strong>${orderRef}</strong> is confirmed.</p><p><a href="${orderUrl}">View &amp; download your tickets</a></p>`,
        })
        await withDbTransaction((db) => {
          const target = db.orders.find((o) => o.reference === orderRef)
          if (target) {
            target.emailDeliveryStatus = emailRes.sent
              ? 'Sent'
              : emailRes.provider === 'unconfigured'
                ? 'Unconfigured'
                : 'Failed'
            target.emailDeliveryReason = emailRes.reason
          }
        })
      }
    }
  }

  const data = await withDbTransaction((db) => {
    releaseExpiredReservationsInDb(db)
    const order = db.orders.find((o) => o.reference === orderRef)
    if (!order) return null
    const event = db.events.find((e) => e.id === order.eventId)
    const tickets = (db.tickets ?? []).filter((t) => t.orderRef === order.reference)
    return {
      order: {
        reference: order.reference,
        status: order.status,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        companyName: order.companyName ?? null,
        quantity: order.quantity,
        ticketTypeName: order.ticketTypeName,
        subtotalNgn: order.subtotalNgn,
        serviceFeeNgn: order.serviceFeeNgn,
        gatewayFeeNgn: order.gatewayFeeNgn,
        totalNgn: order.totalNgn,
        expiresAt: order.expiresAt ?? null,
        emailDeliveryStatus: order.emailDeliveryStatus ?? 'Pending',
        emailDeliveryReason: order.emailDeliveryReason ?? null,
        createdAt: order.createdAt,
      },
      event: event
        ? {
            name: event.name,
            slug: event.slug ?? null,
            poster: event.poster,
            venue: event.venue,
            address: event.address,
            city: event.city,
            state: event.state,
            startAt: event.startAt,
            endAt: event.endAt,
            timezone: event.timezone,
          }
        : null,
      tickets: tickets.map((t) => ({
        id: t.id,
        ticketCode: t.ticketCode,
        qrPayload: t.qrPayload,
        ticketTypeName: t.ticketTypeName,
        holderName: t.holderName,
        holderEmail: t.holderEmail,
        status: t.status,
        issuedAt: t.issuedAt,
      })),
    }
  })

  if (!data) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 })
  }

  return NextResponse.json(data)
}
