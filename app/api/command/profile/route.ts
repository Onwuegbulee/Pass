import { NextResponse, type NextRequest } from 'next/server'
import {
  SESSION_COOKIE_NAME,
  createSession,
  getClientMeta,
  getSessionFromCookies,
  sanitizeSuperAdmin,
} from '@/lib/server/auth'
import { hashPassword, verifyPassword } from '@/lib/server/crypto'
import { addAudit, readDb, writeDb } from '@/lib/server/store'

export async function PATCH(req: NextRequest) {
  const active = await getSessionFromCookies()
  if (!active || active.principalType !== 'SUPER_ADMIN' || !active.superAdmin) {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  const body = await req.json()
  const db = readDb()
  const admin = db.superAdminUsers.find((u) => u.id === active.superAdmin!.id)
  if (!admin) return NextResponse.json({ error: 'Profile not found.' }, { status: 404 })

  const { ip, userAgent } = getClientMeta(req)

  if (body.kind === 'profile') {
    if (body.fullName?.trim()) admin.fullName = String(body.fullName).trim()
    if (body.email?.trim()) admin.email = String(body.email).trim().toLowerCase()
    if (typeof body.twoFactorEnabled === 'boolean') admin.twoFactorEnabled = body.twoFactorEnabled
    addAudit(db, {
      actor: admin.fullName,
      actorType: 'SUPER_ADMIN',
      action: 'Updated Super Admin profile settings',
      resource: admin.email,
      ip,
      userAgent,
      outcome: 'Success',
    })
    writeDb(db)
    return NextResponse.json({ ok: true, user: sanitizeSuperAdmin(admin) })
  }

  if (body.kind === 'password') {
    if (!verifyPassword(String(body.currentPassword ?? ''), admin.passwordHash)) {
      return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 })
    }
    const next = String(body.newPassword ?? '')
    if (next.length < db.platformSettings.security.minPasswordLength) {
      return NextResponse.json(
        { error: `New password must be at least ${db.platformSettings.security.minPasswordLength} characters.` },
        { status: 400 },
      )
    }
    if (next === String(body.currentPassword ?? '')) {
      return NextResponse.json(
        { error: 'New password must be different from the current password.' },
        { status: 400 },
      )
    }
    admin.passwordHash = hashPassword(next)
    admin.mustChangePassword = false
    admin.sessionVersion = (admin.sessionVersion ?? 1) + 1
    addAudit(db, {
      actor: admin.fullName,
      actorType: 'SUPER_ADMIN',
      action: 'Changed Super Admin password',
      resource: admin.email,
      ip,
      userAgent,
      outcome: 'Success',
    })
    writeDb(db)

    // Re-issue a fresh signed cookie tied to the updated sessionVersion
    const { rawToken, maxAgeSeconds } = createSession({
      principalType: 'SUPER_ADMIN',
      principalId: admin.id,
      sessionVersion: admin.sessionVersion,
      rememberMe: active.session.rememberMe,
      ip,
      userAgent,
    })

    const res = NextResponse.json({
      ok: true,
      mustChangePassword: false,
      redirectTo: '/superadmin/dashboard',
      message: 'Password updated successfully.',
    })
    res.cookies.set(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: maxAgeSeconds,
    })
    return res
  }

  if (body.kind === 'revoke_session') {
    const s = db.sessions.find((rec) => rec.id === body.sessionId && rec.principalId === admin.id)
    if (s) s.revokedAt = new Date().toISOString()
    writeDb(db)
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Invalid profile action.' }, { status: 400 })
}
