import { NextResponse, type NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import { getClientMeta, getSessionFromCookies } from '@/lib/server/auth'
import { addAudit, readDb, writeDb } from '@/lib/server/store'
import type { CommandEnquiry } from '@/lib/command-types'

export async function POST(req: NextRequest) {
  const active = await getSessionFromCookies()
  if (!active || active.principalType !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }
  const body = await req.json()
  if (!body?.clientName?.trim() || !body?.proposedEvent?.trim() || !body?.email?.trim()) {
    return NextResponse.json({ error: 'Client name, email, and proposed event are required.' }, { status: 400 })
  }

  const db = readDb()
  const nowIso = new Date().toISOString()
  const entry: CommandEnquiry = {
    id: `enq-${randomUUID().slice(0, 8)}`,
    reference: `ENQ-2026-0${43 + db.enquiries.length}`,
    clientName: String(body.clientName).trim(),
    organisation: String(body.organisation ?? body.clientName).trim(),
    email: String(body.email).trim(),
    phone: String(body.phone ?? '').trim(),
    proposedEvent: String(body.proposedEvent).trim(),
    eventDate: String(body.eventDate ?? '2027-05-15'),
    eventLocation: String(body.eventLocation ?? 'Port Harcourt, Rivers State').trim(),
    estimatedAttendance: Math.max(10, Number(body.estimatedAttendance) || 500),
    category: String(body.category ?? 'Business'),
    requirements: String(body.requirements ?? '').trim(),
    internalNotes: [],
    status: 'New',
    convertedEventId: null,
    createdAt: nowIso,
    history: [{ at: nowIso, actor: active.superAdmin?.fullName ?? 'Super Admin', note: 'Enquiry logged.' }],
  }
  db.enquiries.unshift(entry)
  const { ip, userAgent } = getClientMeta(req)
  addAudit(db, {
    actor: active.superAdmin?.fullName ?? 'Super Admin',
    actorType: 'SUPER_ADMIN',
    action: `Logged client enquiry ${entry.reference}`,
    resource: entry.reference,
    ip,
    userAgent,
    outcome: 'Success',
  })
  writeDb(db)
  return NextResponse.json({ ok: true, enquiry: entry })
}

export async function PATCH(req: NextRequest) {
  const active = await getSessionFromCookies()
  if (!active || active.principalType !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }
  const body = await req.json()
  const db = readDb()
  const enq = db.enquiries.find((e) => e.id === body?.id)
  if (!enq) return NextResponse.json({ error: 'Enquiry not found.' }, { status: 404 })
  const nowIso = new Date().toISOString()

  if (body.status && body.status !== enq.status) {
    enq.history.unshift({
      at: nowIso,
      actor: active.superAdmin?.fullName ?? 'Super Admin',
      note: `Status updated: ${enq.status} → ${body.status}`,
    })
    enq.status = body.status
  }
  if (body.note?.trim()) {
    enq.internalNotes.unshift(String(body.note).trim())
    enq.history.unshift({
      at: nowIso,
      actor: active.superAdmin?.fullName ?? 'Super Admin',
      note: `Note added: ${String(body.note).trim()}`,
    })
  }
  writeDb(db)
  return NextResponse.json({ ok: true, enquiry: enq })
}
