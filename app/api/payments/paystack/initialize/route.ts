import { NextResponse, type NextRequest } from 'next/server'
import { initializePaystackPayment } from '@/lib/server/paystack'
import { readDb } from '@/lib/server/store'

export async function POST(req: NextRequest) {
  const body = await req.json()
  const orderRef = String(body?.orderRef ?? '').trim()
  if (!orderRef) return NextResponse.json({ error: 'orderRef is required.' }, { status: 400 })

  const db = readDb()
  const order = db.orders.find((o) => o.reference === orderRef)
  if (!order) return NextResponse.json({ error: 'Order not found.' }, { status: 404 })
  if (order.status === 'Successful') {
    return NextResponse.json({ error: 'Order has already been paid.' }, { status: 400 })
  }

  const callbackUrl = `${req.nextUrl.origin}/workspace/${order.eventId}?paymentRef=${encodeURIComponent(order.reference)}`
  const init = await initializePaystackPayment({
    email: order.customerEmail,
    amountNgn: order.totalNgn,
    reference: order.reference,
    callbackUrl,
    metadata: { eventId: order.eventId, orderRef: order.reference },
  })

  if (!init.ok) {
    return NextResponse.json(
      { error: init.error, configured: init.configured },
      { status: init.configured ? 502 : 503 },
    )
  }

  return NextResponse.json({
    ok: true,
    authorizationUrl: init.authorizationUrl,
    accessCode: init.accessCode,
    reference: init.reference,
  })
}
