import { NextResponse, type NextRequest } from 'next/server'
import {
  SESSION_COOKIE_NAME,
  createSession,
  getClientMeta,
  sanitizeEventAccount,
  sanitizeOrganisationAccount,
  sanitizeSuperAdmin,
} from '@/lib/server/auth'
import { verifyPassword } from '@/lib/server/crypto'
import { checkRateLimit } from '@/lib/server/rate-limit'
import { addAudit, readDb, writeDb } from '@/lib/server/store'

export async function POST(req: NextRequest) {
  const { ip, userAgent } = getClientMeta(req)
  const rl = checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many sign-in attempts. Please wait ${rl.retryAfterSeconds} seconds and try again.` },
      { status: 429 },
    )
  }

  try {
    const body = await req.json()
    const identifier = String(body?.identifier ?? '').trim().toLowerCase()
    const password = String(body?.password ?? '')
    const rememberMe = Boolean(body?.rememberMe)
    const portal = body?.portal === 'operations' ? 'operations' : 'command'

    if (!identifier || !password) {
      return NextResponse.json(
        { error: 'Please enter both your email/username and password.' },
        { status: 400 },
      )
    }

    const db = readDb()
    const nowIso = new Date().toISOString()

    if (portal === 'command') {
      if (db.superAdminUsers.length === 0) {
        console.error('[PASS auth] No Super Admin provisioned. Check PASS_SUPER_ADMIN_EMAIL and PASS_SUPER_ADMIN_PASSWORD.')
        return NextResponse.json(
          {
            error:
              'Super Admin account is not provisioned in this environment. Set PASS_SUPER_ADMIN_EMAIL and PASS_SUPER_ADMIN_PASSWORD in Vercel Environment Variables and redeploy.',
          },
          { status: 503 },
        )
      }

      const admin = db.superAdminUsers.find(
        (u) => u.email.toLowerCase() === identifier || u.username.toLowerCase() === identifier,
      )

      if (!admin || !verifyPassword(password, admin.passwordHash)) {
        if (admin) {
          admin.loginHistory.unshift({ at: nowIso, ip, userAgent, outcome: 'Failed' })
          admin.loginHistory = admin.loginHistory.slice(0, 20)
        }
        addAudit(db, {
          actor: identifier,
          actorType: 'SUPER_ADMIN',
          action: 'Failed Super Admin sign-in attempt',
          resource: 'PASS Command Auth',
          ip,
          userAgent,
          outcome: 'Failed',
        })
        writeDb(db)
        return NextResponse.json({ error: 'Invalid credentials. Please check and try again.' }, { status: 401 })
      }

      if (admin.active === false) {
        return NextResponse.json(
          { error: 'This Super Admin account has been deactivated.' },
          { status: 403 },
        )
      }

      admin.lastLoginAt = nowIso
      admin.loginHistory.unshift({ at: nowIso, ip, userAgent, outcome: 'Success' })
      admin.loginHistory = admin.loginHistory.slice(0, 20)
      addAudit(db, {
        actor: admin.fullName,
        actorType: 'SUPER_ADMIN',
        action: 'Signed in to PASS Command',
        resource: `SuperAdmin:${admin.email}`,
        ip,
        userAgent,
        outcome: 'Success',
      })
      writeDb(db)

      const { rawToken, maxAgeSeconds } = createSession({
        principalType: 'SUPER_ADMIN',
        principalId: admin.id,
        sessionVersion: admin.sessionVersion ?? 1,
        rememberMe,
        ip,
        userAgent,
      })

      const res = NextResponse.json({
        ok: true,
        principalType: 'SUPER_ADMIN',
        mustChangePassword: Boolean(admin.mustChangePassword),
        redirectTo: admin.mustChangePassword
          ? '/superadmin/change-password'
          : '/superadmin/dashboard',
        user: sanitizeSuperAdmin(admin),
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

    // Organisation-owned Account sign-in for PASS Operations (primary model)
    const orgAccount = (db.organisationAccounts ?? []).find(
      (a) =>
        a.username.toLowerCase() === identifier ||
        a.accountCode.toLowerCase() === identifier,
    )

    if (orgAccount) {
      if (orgAccount.status !== 'Active') {
        addAudit(db, {
          actor: orgAccount.username,
          actorType: 'ORGANISATION_ACCOUNT',
          action: `Blocked sign-in to ${orgAccount.status} organisation account`,
          resource: orgAccount.accountCode,
          ip,
          userAgent,
          outcome: 'Blocked',
        })
        writeDb(db)
        return NextResponse.json(
          { error: `This organisation account is currently ${orgAccount.status}. Contact PASS Command.` },
          { status: 403 },
        )
      }

      if (!verifyPassword(password, orgAccount.passwordHash)) {
        orgAccount.failedLoginAttempts += 1
        orgAccount.loginHistory.unshift({ at: nowIso, ip, userAgent, outcome: 'Failed' })
        orgAccount.loginHistory = orgAccount.loginHistory.slice(0, 20)
        addAudit(db, {
          actor: orgAccount.username,
          actorType: 'ORGANISATION_ACCOUNT',
          action: 'Failed Organisation Account sign-in (invalid password)',
          resource: orgAccount.accountCode,
          ip,
          userAgent,
          outcome: 'Failed',
        })
        writeDb(db)
        return NextResponse.json({ error: 'Invalid organisation username or password.' }, { status: 401 })
      }

      orgAccount.failedLoginAttempts = 0
      orgAccount.lastLoginAt = nowIso
      orgAccount.loginHistory.unshift({ at: nowIso, ip, userAgent, outcome: 'Success' })
      orgAccount.loginHistory = orgAccount.loginHistory.slice(0, 20)
      addAudit(db, {
        actor: orgAccount.username,
        actorType: 'ORGANISATION_ACCOUNT',
        action: 'Signed in to PASS Organisation dashboard',
        resource: orgAccount.accountCode,
        ip,
        userAgent,
        outcome: 'Success',
      })
      writeDb(db)

      const { rawToken, maxAgeSeconds } = createSession({
        principalType: 'ORGANISATION_ACCOUNT',
        principalId: orgAccount.id,
        organisationId: orgAccount.organisationId,
        sessionVersion: orgAccount.sessionVersion ?? 1,
        rememberMe,
        ip,
        userAgent,
      })

      const res = NextResponse.json({
        ok: true,
        principalType: 'ORGANISATION_ACCOUNT',
        organisationAccount: sanitizeOrganisationAccount(orgAccount),
        redirectTo: `/org/${orgAccount.organisationId}`,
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

    // Fallback: legacy Event-owned Account sign-in
    const account = db.eventAccounts.find(
      (a) =>
        a.loginIdentifier.toLowerCase() === identifier ||
        a.accountCode.toLowerCase() === identifier,
    )

    if (!account) {
      addAudit(db, {
        actor: identifier,
        actorType: 'EVENT_ACCOUNT',
        action: 'Failed Event Account sign-in (unknown identifier)',
        resource: 'PASS Operations Auth',
        ip,
        userAgent,
        outcome: 'Failed',
      })
      writeDb(db)
      return NextResponse.json({ error: 'Invalid event account identifier or password.' }, { status: 401 })
    }

    if (account.status !== 'Active') {
      addAudit(db, {
        actor: account.loginIdentifier,
        actorType: 'EVENT_ACCOUNT',
        action: `Blocked sign-in to ${account.status} event account`,
        resource: account.accountCode,
        eventId: account.eventId,
        ip,
        userAgent,
        outcome: 'Blocked',
      })
      writeDb(db)
      return NextResponse.json(
        { error: `This event account is currently ${account.status}. Contact PASS Command.` },
        { status: 403 },
      )
    }

    if (!verifyPassword(password, account.passwordHash)) {
      account.failedLoginAttempts += 1
      account.loginHistory.unshift({ at: nowIso, ip, userAgent, outcome: 'Failed' })
      account.loginHistory = account.loginHistory.slice(0, 20)
      addAudit(db, {
        actor: account.loginIdentifier,
        actorType: 'EVENT_ACCOUNT',
        action: 'Failed Event Account sign-in (invalid password)',
        resource: account.accountCode,
        eventId: account.eventId,
        ip,
        userAgent,
        outcome: 'Failed',
      })
      writeDb(db)
      return NextResponse.json({ error: 'Invalid event account identifier or password.' }, { status: 401 })
    }

    account.failedLoginAttempts = 0
    account.lastLoginAt = nowIso
    account.loginHistory.unshift({ at: nowIso, ip, userAgent, outcome: 'Success' })
    account.loginHistory = account.loginHistory.slice(0, 20)
    addAudit(db, {
      actor: account.loginIdentifier,
      actorType: 'EVENT_ACCOUNT',
      action: 'Signed in to PASS Operations workspace',
      resource: account.accountCode,
      eventId: account.eventId,
      ip,
      userAgent,
      outcome: 'Success',
    })
    writeDb(db)

    const { rawToken, maxAgeSeconds } = createSession({
      principalType: 'EVENT_ACCOUNT',
      principalId: account.id,
      eventId: account.eventId,
      sessionVersion: account.sessionVersion ?? 1,
      rememberMe,
      ip,
      userAgent,
    })

    const res = NextResponse.json({
      ok: true,
      principalType: 'EVENT_ACCOUNT',
      account: sanitizeEventAccount(account),
      redirectTo: `/workspace/${account.eventId}`,
    })
    res.cookies.set(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: maxAgeSeconds,
    })
    return res
  } catch (err) {
    const errName = err instanceof Error ? err.name : 'UnknownError'
    const errCode = (err as NodeJS.ErrnoException)?.code ?? 'NO_CODE'
    console.error('[PASS auth] Login handler error', { errName, errCode })
    return NextResponse.json({ error: 'Authentication service error.' }, { status: 500 })
  }
}
