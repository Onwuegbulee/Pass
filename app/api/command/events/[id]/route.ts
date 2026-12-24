import { NextResponse, type NextRequest } from 'next/server'
import { getClientMeta, getSessionFromCookies } from '@/lib/server/auth'
import { addAudit, readDb, writeDb } from '@/lib/server/store'

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const active = await getSessionFromCookies()
  if (!active || active.principalType !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  const { id } = await context.params
  const body = await req.json()
  const db = readDb()
  const event = db.events.find((e) => e.id === id)
  if (!event) return NextResponse.json({ error: 'Event not found.' }, { status: 404 })

  const beforeStatus = event.status
  const allowedFields = [
    'name',
    'description',
    'category',
    'venue',
    'city',
    'state',
    'capacity',
    'status',
    'visibility',
    'featuredOnHomepage',
    'hiddenFromPublic',
  ] as const

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      ;(event as unknown as Record<string, unknown>)[field] = body[field]
    }
  }
  event.updatedAt = new Date().toISOString()

  if (body.status === 'Live') {
    const ws = db.eventWorkspaces.find((w) => w.eventId === id)
    if (ws) ws.status = 'Live'
  }
  if (body.status === 'Archived') {
    const ws = db.eventWorkspaces.find((w) => w.eventId === id)
    if (ws) ws.status = 'Archived'
  }

  const { ip, userAgent } = getClientMeta(req)
  addAudit(db, {
    actor: active.superAdmin?.fullName ?? 'Super Admin',
    actorType: 'SUPER_ADMIN',
    action: `Updated event ${event.eventCode}`,
    resource: event.eventCode,
    eventId: event.id,
    beforeValue: body.status ? `Status: ${beforeStatus}` : undefined,
    afterValue: body.status ? `Status: ${event.status}` : 'Metadata updated',
    ip,
    userAgent,
    outcome: 'Success',
  })
  writeDb(db)
  return NextResponse.json({ ok: true, event })
}
