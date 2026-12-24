import { NextResponse, type NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import { getSessionFromCookies } from '@/lib/server/auth'
import { addAudit, readDb, withDbTransaction } from '@/lib/server/store'
import type { CommandDispute, DisputeStatus } from '@/lib/command-types'

async function authorizeEvent(eventId: string) {
  const active = await getSessionFromCookies()
  if (!active) return { ok: false as const, status: 401, error: 'Authentication required.' }
  if (active.principalType === 'EVENT_ACCOUNT' && active.eventAccount?.eventId !== eventId) {
    return { ok: false as const, status: 403, error: 'Forbidden. Cross-event access denied.' }
  }
  if (active.principalType === 'ORGANISATION_ACCOUNT') {
    const ev = readDb().events.find((e) => e.id === eventId)
    if (!ev || ev.organisationId !== active.organisationAccount?.organisationId) {
      return { ok: false as const, status: 403, error: 'Forbidden. Cross-organisation access denied.' }
    }
  }
  return { ok: true as const, active }
}

export async function POST(req: NextRequest, context: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await context.params
  const auth = await authorizeEvent(eventId)
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json()
  const customerName = String(body?.customerName ?? '').trim()
  const customerEmail = String(body?.customerEmail ?? '').trim().toLowerCase()
  const subject = String(body?.subject ?? '').trim()
  const description = String(body?.description ?? '').trim()
  const orderRef = String(body?.orderRef ?? '').trim() || undefined
  const handledByStaff = String(body?.handledByStaff ?? '').trim() || undefined

  if (!customerName || !subject) {
    return NextResponse.json({ error: 'Customer name and dispute subject are required.' }, { status: 400 })
  }

  const dispute = await withDbTransaction((db) => {
    if (!db.disputes) db.disputes = []
    const nowIso = new Date().toISOString()
    const rec: CommandDispute = {
      id: `dsp-${randomUUID().slice(0, 8)}`,
      reference: `DSP-${Math.floor(10000 + Math.random() * 89999)}`,
      eventId,
      orderRef,
      customerName,
      customerEmail,
      subject,
      description,
      evidenceNotes: [],
      status: 'Open',
      handledByStaff,
      createdAt: nowIso,
      updatedAt: nowIso,
    }
    db.disputes.unshift(rec)
    addAudit(db, {
      actor: auth.active.superAdmin?.fullName ?? auth.active.eventAccount?.loginIdentifier ?? 'Operations',
      actorType: auth.active.principalType,
      performedByStaff: handledByStaff,
      action: `Opened dispute ${rec.reference}: ${rec.subject}`,
      resource: rec.reference,
      eventId,
      ip: '127.0.0.1',
      userAgent: 'PASS Operations',
      outcome: 'Success',
    })
    return rec
  })

  return NextResponse.json({ ok: true, dispute }, { status: 201 })
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await context.params
  const auth = await authorizeEvent(eventId)
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json()
  const id = String(body?.id ?? '')
  const status = body?.status as DisputeStatus | undefined
  const evidenceNote = String(body?.evidenceNote ?? '').trim()
  const resolution = String(body?.resolution ?? '').trim()
  const associatedRefundRef = String(body?.associatedRefundRef ?? '').trim()
  const handledByStaff = String(body?.handledByStaff ?? '').trim() || undefined

  const result = await withDbTransaction((db) => {
    if (!db.disputes) db.disputes = []
    const rec = db.disputes.find((d) => d.id === id && d.eventId === eventId)
    if (!rec) return { ok: false as const, status: 404, error: 'Dispute not found for this event.' }

    const beforeStatus = rec.status
    if (status) rec.status = status
    if (evidenceNote) rec.evidenceNotes.unshift(evidenceNote)
    if (resolution) rec.resolution = resolution
    if (associatedRefundRef) rec.associatedRefundRef = associatedRefundRef
    if (handledByStaff) rec.handledByStaff = handledByStaff
    rec.updatedAt = new Date().toISOString()

    addAudit(db, {
      actor: auth.active.superAdmin?.fullName ?? auth.active.eventAccount?.loginIdentifier ?? 'Operations',
      actorType: auth.active.principalType,
      performedByStaff: handledByStaff ?? rec.handledByStaff,
      action: `Updated dispute ${rec.reference}`,
      resource: rec.reference,
      eventId,
      beforeValue: beforeStatus,
      afterValue: rec.status,
      ip: '127.0.0.1',
      userAgent: 'PASS Operations',
      outcome: 'Success',
    })
    return { ok: true as const, dispute: rec }
  })

  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json(result)
}
