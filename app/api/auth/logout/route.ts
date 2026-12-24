import { NextResponse, type NextRequest } from 'next/server'
import {
  SESSION_COOKIE_NAME,
  getActiveAuthFromToken,
  getClientMeta,
  revokeSessionByToken,
} from '@/lib/server/auth'
import { addAudit, readDb, writeDb } from '@/lib/server/store'

export async function POST(req: NextRequest) {
  const raw = req.cookies.get(SESSION_COOKIE_NAME)?.value
  const active = await getActiveAuthFromToken(raw)
  if (active) {
    revokeSessionByToken(raw)
    const db = readDb()
    const { ip, userAgent } = getClientMeta(req)
    addAudit(db, {
      actor: active.superAdmin?.fullName ?? active.eventAccount?.loginIdentifier ?? 'User',
      actorType: active.principalType,
      action: 'Signed out and revoked session',
      resource: active.session.id,
      eventId: active.eventAccount?.eventId,
      ip,
      userAgent,
      outcome: 'Success',
    })
    writeDb(db)
  }

  const res = NextResponse.json({ ok: true })
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
  return res
}
