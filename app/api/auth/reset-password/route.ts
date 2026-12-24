import { NextResponse, type NextRequest } from 'next/server'
import { getClientMeta } from '@/lib/server/auth'
import { hashPassword, hashToken } from '@/lib/server/crypto'
import { addAudit, readDb, writeDb } from '@/lib/server/store'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const rawToken = String(body?.token ?? '').trim()
    const newPassword = String(body?.password ?? '')

    if (!rawToken) {
      return NextResponse.json({ error: 'Missing password reset token.' }, { status: 400 })
    }
    if (newPassword.length < 10) {
      return NextResponse.json({ error: 'Password must be at least 10 characters long.' }, { status: 400 })
    }

    const db = readDb()
    const tokenHash = hashToken(rawToken)
    const record = db.passwordResetTokens.find((t) => t.tokenHash === tokenHash)
    if (!record || record.usedAt || new Date(record.expiresAt).getTime() <= Date.now()) {
      return NextResponse.json({ error: 'This reset link is invalid, expired, or has already been used.' }, { status: 400 })
    }

    const { ip, userAgent } = getClientMeta(req)
    const nowIso = new Date().toISOString()

    if (record.principalType === 'SUPER_ADMIN') {
      const admin = db.superAdminUsers.find((u) => u.id === record.principalId)
      if (!admin) return NextResponse.json({ error: 'Account not found.' }, { status: 404 })
      admin.passwordHash = hashPassword(newPassword)
      // Revoke existing sessions
      for (const s of db.sessions) {
        if (s.principalType === 'SUPER_ADMIN' && s.principalId === admin.id && !s.revokedAt) {
          s.revokedAt = nowIso
        }
      }
      addAudit(db, {
        actor: admin.fullName,
        actorType: 'SUPER_ADMIN',
        action: 'Completed password reset (existing sessions revoked)',
        resource: admin.email,
        ip,
        userAgent,
        outcome: 'Success',
      })
    } else {
      const acc = db.eventAccounts.find((a) => a.id === record.principalId)
      if (!acc) return NextResponse.json({ error: 'Event account not found.' }, { status: 404 })
      acc.passwordHash = hashPassword(newPassword)
      acc.failedLoginAttempts = 0
      for (const s of db.sessions) {
        if (s.principalType === 'EVENT_ACCOUNT' && s.principalId === acc.id && !s.revokedAt) {
          s.revokedAt = nowIso
        }
      }
      addAudit(db, {
        actor: acc.loginIdentifier,
        actorType: 'EVENT_ACCOUNT',
        action: 'Reset Event Account password',
        resource: acc.accountCode,
        eventId: acc.eventId,
        ip,
        userAgent,
        outcome: 'Success',
      })
    }

    record.usedAt = nowIso
    writeDb(db)
    return NextResponse.json({ ok: true, message: 'Password updated successfully. You may now sign in.' })
  } catch {
    return NextResponse.json({ error: 'Unable to reset password.' }, { status: 500 })
  }
}
