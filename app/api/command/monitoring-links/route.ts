import { NextResponse, type NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import { getClientMeta, getSessionFromCookies } from '@/lib/server/auth'
import { generateOpaqueToken, hashPassword, hashToken } from '@/lib/server/crypto'
import { addAudit, readDb, writeDb } from '@/lib/server/store'

export async function POST(req: NextRequest) {
  const active = await getSessionFromCookies()
  if (!active || active.principalType !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  const body = await req.json()
  const eventId = String(body?.eventId ?? '')
  const title = String(body?.title ?? '').trim() || 'Executive Read-Only View'
  const expiresDays = Math.min(90, Math.max(1, Number(body?.expiresDays) || 7))
  const password = String(body?.password ?? '').trim()
  const visibility = {
    eventDetails: Boolean(body?.visibility?.eventDetails ?? true),
    ticketSales: Boolean(body?.visibility?.ticketSales ?? true),
    ticketAvailability: Boolean(body?.visibility?.ticketAvailability ?? true),
    eventStatus: Boolean(body?.visibility?.eventStatus ?? true),
    attendeeStats: Boolean(body?.visibility?.attendeeStats ?? true),
    checkInStats: Boolean(body?.visibility?.checkInStats ?? true),
    revenue: Boolean(body?.visibility?.revenue ?? false),
  }

  const db = readDb()
  const event = db.events.find((e) => e.id === eventId)
  if (!event) return NextResponse.json({ error: 'Event not found.' }, { status: 404 })

  const rawToken = generateOpaqueToken(28)
  const nowIso = new Date().toISOString()
  const record = {
    id: `mon-${randomUUID().slice(0, 8)}`,
    eventId,
    title,
    tokenHash: hashToken(rawToken),
    devPreviewToken: process.env.NODE_ENV !== 'production' ? rawToken : undefined,
    passwordHash: password ? hashPassword(password) : null,
    visibility,
    expiresAt: new Date(Date.now() + expiresDays * 24 * 60 * 60 * 1000).toISOString(),
    revokedAt: null,
    createdBy: active.superAdmin?.fullName ?? 'Super Admin',
    createdAt: nowIso,
    viewCount: 0,
  }
  db.eventMonitoringTokens.unshift(record)

  const { ip, userAgent } = getClientMeta(req)
  addAudit(db, {
    actor: active.superAdmin?.fullName ?? 'Super Admin',
    actorType: 'SUPER_ADMIN',
    action: 'Generated restricted read-only monitoring link',
    resource: `${event.eventCode} · ${title}`,
    eventId,
    afterValue: `Expires ${record.expiresAt.slice(0, 10)}${password ? ' · Password protected' : ''}`,
    ip,
    userAgent,
    outcome: 'Success',
  })
  writeDb(db)

  return NextResponse.json({
    ok: true,
    id: record.id,
    monitoringUrl: `/monitor/${rawToken}`,
    expiresAt: record.expiresAt,
  })
}

export async function DELETE(req: NextRequest) {
  const active = await getSessionFromCookies()
  if (!active || active.principalType !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }
  const id = req.nextUrl.searchParams.get('id')
  const db = readDb()
  const token = db.eventMonitoringTokens.find((t) => t.id === id)
  if (!token) return NextResponse.json({ error: 'Monitoring link not found.' }, { status: 404 })
  token.revokedAt = new Date().toISOString()

  const { ip, userAgent } = getClientMeta(req)
  addAudit(db, {
    actor: active.superAdmin?.fullName ?? 'Super Admin',
    actorType: 'SUPER_ADMIN',
    action: 'Revoked monitoring link',
    resource: token.title,
    eventId: token.eventId,
    ip,
    userAgent,
    outcome: 'Success',
  })
  writeDb(db)
  return NextResponse.json({ ok: true })
}
