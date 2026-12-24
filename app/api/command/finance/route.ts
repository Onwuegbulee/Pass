import { NextResponse, type NextRequest } from 'next/server'
import { getClientMeta, getSessionFromCookies } from '@/lib/server/auth'
import { addAudit, readDb, writeDb } from '@/lib/server/store'

export async function PATCH(req: NextRequest) {
  const active = await getSessionFromCookies()
  if (!active || active.principalType !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  const body = await req.json()
  const db = readDb()
  const { ip, userAgent } = getClientMeta(req)
  const nowIso = new Date().toISOString()

  if (body.kind === 'settlement') {
    const stl = db.settlements.find((s) => s.id === body.id)
    if (!stl) return NextResponse.json({ error: 'Settlement not found.' }, { status: 404 })
    const before = stl.status
    if (body.status) stl.status = body.status
    if (body.externalPaymentRef !== undefined) stl.externalPaymentRef = body.externalPaymentRef
    if (body.proofOfPaymentFile !== undefined) stl.proofOfPaymentFile = body.proofOfPaymentFile
    stl.updatedAt = nowIso
    stl.history.unshift({
      at: nowIso,
      actor: active.superAdmin?.fullName ?? 'Super Admin',
      note: body.note || `Status updated from ${before} to ${stl.status}.`,
    })
    addAudit(db, {
      actor: active.superAdmin?.fullName ?? 'Super Admin',
      actorType: 'SUPER_ADMIN',
      action: `Settlement ${stl.reference} transitioned`,
      resource: stl.reference,
      eventId: stl.eventId,
      beforeValue: before,
      afterValue: stl.status,
      ip,
      userAgent,
      outcome: 'Success',
    })
    writeDb(db)
    return NextResponse.json({ ok: true, settlement: stl })
  }

  if (body.kind === 'refund') {
    const rfd = db.refunds.find((r) => r.id === body.id)
    if (!rfd) return NextResponse.json({ error: 'Refund not found.' }, { status: 404 })
    const before = rfd.status
    rfd.status = body.status
    addAudit(db, {
      actor: active.superAdmin?.fullName ?? 'Super Admin',
      actorType: 'SUPER_ADMIN',
      action: `Refund ${rfd.reference} updated`,
      resource: rfd.reference,
      eventId: rfd.eventId,
      beforeValue: before,
      afterValue: rfd.status,
      ip,
      userAgent,
      outcome: 'Success',
    })
    writeDb(db)
    return NextResponse.json({ ok: true, refund: rfd })
  }

  return NextResponse.json({ error: 'Invalid finance action.' }, { status: 400 })
}
