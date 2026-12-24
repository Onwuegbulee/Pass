import { NextResponse, type NextRequest } from 'next/server'
import { verifyPaystackSignature } from '@/lib/server/paystack'
import { withDbTransaction } from '@/lib/server/store'
import { confirmPaymentAndIssueInDb } from '@/lib/server/ticketing-engine'

export async function POST(req: NextRequest) {
  const rawBody = await req.text()
  const signature = req.headers.get('x-paystack-signature')

  if (!verifyPaystackSignature(rawBody, signature)) {
    return NextResponse.json({ error: 'Invalid Paystack webhook signature.' }, { status: 401 })
  }

  const payload = JSON.parse(rawBody)
  if (payload?.event !== 'charge.success') {
    return NextResponse.json({ ok: true, ignored: true })
  }

  const reference = String(payload?.data?.reference ?? '').trim()
  const providerRef = String(payload?.data?.id ?? reference)
  const amountNgn = Math.round(Number(payload?.data?.amount ?? 0) / 100)
  const channel = String(payload?.data?.channel ?? 'Card')

  const result = await withDbTransaction((db) =>
    confirmPaymentAndIssueInDb(db, {
      orderRef: reference,
      providerRef,
      amountNgn,
      channel,
      webhookEventKey: `paystack:${payload.event}:${providerRef}`,
    }),
  )

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }

  return NextResponse.json({ ok: true, idempotent: result.idempotent })
}
