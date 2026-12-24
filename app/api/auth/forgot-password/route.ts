import { NextResponse, type NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import { getClientMeta } from '@/lib/server/auth'
import { generateOpaqueToken, hashToken } from '@/lib/server/crypto'
import { addAudit, readDb, writeDb } from '@/lib/server/store'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const email = String(body?.email ?? '').trim().toLowerCase()
    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Please provide a valid email address.' }, { status: 400 })
    }

    const db = readDb()
    const { ip, userAgent } = getClientMeta(req)
    const admin = db.superAdminUsers.find((u) => u.email.toLowerCase() === email)
    const eventAcc = !admin
      ? db.eventAccounts.find(
          (a) =>
            a.designatedContactEmail.toLowerCase() === email ||
            a.loginIdentifier.toLowerCase() === email,
        )
      : undefined

    let devResetUrl: string | undefined
    if (admin || eventAcc) {
      const rawToken = generateOpaqueToken(24)
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString()
      db.passwordResetTokens.unshift({
        id: `prt-${randomUUID()}`,
        tokenHash: hashToken(rawToken),
        principalType: admin ? 'SUPER_ADMIN' : 'EVENT_ACCOUNT',
        principalId: admin ? admin.id : eventAcc!.id,
        email,
        createdAt: new Date().toISOString(),
        expiresAt,
        usedAt: null,
      })
      addAudit(db, {
        actor: email,
        actorType: admin ? 'SUPER_ADMIN' : 'EVENT_ACCOUNT',
        action: 'Requested password reset link',
        resource: admin ? admin.email : eventAcc!.accountCode,
        eventId: eventAcc?.eventId,
        ip,
        userAgent,
        outcome: 'Success',
      })
      writeDb(db)
      if (process.env.NODE_ENV !== 'production') {
        devResetUrl = `/reset-password?token=${rawToken}`
      }
    }

    return NextResponse.json({
      ok: true,
      message: 'If an account matches that email, a single-use password reset link has been generated (expires in 30 minutes).',
      devResetUrl,
    })
  } catch {
    return NextResponse.json({ error: 'Could not process password reset request.' }, { status: 500 })
  }
}
