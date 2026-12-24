import { NextResponse, type NextRequest } from 'next/server'
import { verifyPaystackTransaction } from '@/lib/server/paystack'
import { withDbTransaction } from '@/lib/server/store'
import { confirmPaymentAndIssueInDb } from '@/lib/server/ticketing-engine'

export async function POST(req: NextRequest) {
  const body = await req.json()
  const reference = String(body?.reference ?? '').trim()
  if (!reference) return NextResponse.json({ error: 'Payment reference is required.' }, { status: 400 })

  // NEVER trust frontend payment success — always verify server-side with Paystack.
  const verified = await verifyPaystackTransaction(reference)
  if (!verified.ok) {
    return NextResponse.json(
      { error: verified.error, configured: verified.configured },
      { status: verified.configured ? 502 : 503 },
    )
  }

  if (verified.status !== 'success') {
    return NextResponse.json(
      { ok: false, status: verified.status, error: `Payment status is ${verified.status}, not success.` },
      { status: 400 },
    )
  }

  const confirmed = await withDbTransaction((db) =>
    confirmPaymentAndIssueInDb(db, {
      orderRef: reference,
      providerRef: verified.providerRef,
      amountNgn: verified.amountNgn,
      channel: verified.channel,
      webhookEventKey: `verify:${reference}:${verified.providerRef}`,
    }),
  )

  if (!confirmed.ok) {
    return NextResponse.json({ error: confirmed.error }, { status: confirmed.status })
  }
  return NextResponse.json(confirmed)
}
