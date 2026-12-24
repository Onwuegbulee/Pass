import { NextResponse, type NextRequest } from 'next/server'
import { getSessionFromCookies } from '@/lib/server/auth'
import { readDb, withDbTransaction } from '@/lib/server/store'
import { createGateInDb, verifyAndCheckInInDb } from '@/lib/server/ticketing-engine'

export async function POST(req: NextRequest, context: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await context.params
  const active = await getSessionFromCookies()
  if (!active) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  if (active.principalType === 'EVENT_ACCOUNT' && active.eventAccount?.eventId !== eventId) {
    return NextResponse.json({ error: 'Forbidden. Cross-event check-in denied.' }, { status: 403 })
  }
  if (active.principalType === 'ORGANISATION_ACCOUNT') {
    const ev = readDb().events.find((e) => e.id === eventId)
    if (!ev || ev.organisationId !== active.organisationAccount?.organisationId) {
      return NextResponse.json({ error: 'Forbidden. Cross-organisation check-in denied.' }, { status: 403 })
    }
  }

  const body = await req.json()
  const action = String(body?.action ?? 'scan')
  const actor =
    active.superAdmin?.fullName ??
    active.organisationAccount?.username ??
    active.eventAccount?.loginIdentifier ??
    'Gate Staff'

  if (action === 'create_gate') {
    const name = String(body?.name ?? '').trim()
    const location = String(body?.location ?? '').trim()
    if (!name) return NextResponse.json({ error: 'Gate name is required.' }, { status: 400 })
    const gate = await withDbTransaction((db) => createGateInDb(db, eventId, name, location))
    return NextResponse.json({ ok: true, gate }, { status: 201 })
  }

  const qrOrCode = String(body?.qrOrCode ?? '').trim()
  const gateName = String(body?.gateName ?? 'Main Gate').trim()
  if (!qrOrCode) return NextResponse.json({ error: 'Enter or scan a QR credential or ticket code.' }, { status: 400 })

  const result = await withDbTransaction((db) =>
    verifyAndCheckInInDb(db, {
      eventId,
      qrOrCode,
      gateName,
      scannedBy: actor,
    }),
  )

  if (!result.ok) {
    const status = result.code === 'DUPLICATE' ? 409 : result.code === 'WRONG_EVENT' ? 403 : 400
    return NextResponse.json(result, { status })
  }
  return NextResponse.json(result)
}
