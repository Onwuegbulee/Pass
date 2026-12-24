import { NextResponse, type NextRequest } from 'next/server'
import {
  getClientMeta,
  getSessionFromCookies,
  revokeAllOrganisationSessions,
  sanitizeOrganisationAccount,
} from '@/lib/server/auth'
import { generateTemporaryPassword, hashPassword } from '@/lib/server/crypto'
import { addAudit, readDb, withDbTransaction } from '@/lib/server/store'

async function requireSuperAdmin() {
  const active = await getSessionFromCookies()
  if (
    !active ||
    active.principalType !== 'SUPER_ADMIN' ||
    !active.superAdmin?.permissions?.includes('SUPER_ADMIN')
  ) {
    return null
  }
  return active
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const active = await requireSuperAdmin()
  if (!active) {
    return NextResponse.json({ error: 'Unauthorised. SUPER_ADMIN required.' }, { status: 401 })
  }

  const { id } = await context.params
  const db = readDb()
  const organisation = (db.organisations ?? []).find((o) => o.id === id)
  if (!organisation) {
    return NextResponse.json({ error: 'Organisation not found.' }, { status: 404 })
  }
  const account = (db.organisationAccounts ?? []).find((a) => a.organisationId === id)
  const events = db.events.filter((e) => e.organisationId === id)

  return NextResponse.json({
    organisation,
    account: account ? sanitizeOrganisationAccount(account) : null,
    events,
  })
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const active = await requireSuperAdmin()
  if (!active || !active.superAdmin) {
    return NextResponse.json({ error: 'Unauthorised. SUPER_ADMIN required.' }, { status: 401 })
  }

  const { id } = await context.params
  const { ip, userAgent } = getClientMeta(req)
  const body = await req.json()
  const action = String(body?.action ?? '')

  if (action === 'edit') {
    const name = String(body?.name ?? '').trim()
    const contactName = String(body?.contactName ?? '').trim()
    const email = String(body?.email ?? '').trim().toLowerCase()
    const phone = String(body?.phone ?? '').trim()

    const result = await withDbTransaction((db) => {
      const org = (db.organisations ?? []).find((o) => o.id === id)
      if (!org) return { ok: false as const, status: 404, error: 'Organisation not found.' }
      const before = `${org.name} / ${org.contactName} / ${org.email} / ${org.phone}`
      if (name) org.name = name
      if (contactName) org.contactName = contactName
      if (email && email.includes('@')) org.email = email
      if (phone) org.phone = phone
      org.updatedAt = new Date().toISOString()
      addAudit(db, {
        actor: active.superAdmin!.fullName,
        actorType: 'SUPER_ADMIN',
        action: `Updated organisation details for ${org.orgCode}`,
        resource: org.orgCode,
        beforeValue: before,
        afterValue: `${org.name} / ${org.contactName} / ${org.email} / ${org.phone}`,
        ip,
        userAgent,
        outcome: 'Success',
      })
      return { ok: true as const, organisation: org }
    })

    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(result)
  }

  if (action === 'regenerate_password') {
    const result = await withDbTransaction((db) => {
      const org = (db.organisations ?? []).find((o) => o.id === id)
      const acc = (db.organisationAccounts ?? []).find((a) => a.organisationId === id)
      if (!org || !acc) {
        return { ok: false as const, status: 404, error: 'Organisation account not found.' }
      }

      const temporaryPassword = generateTemporaryPassword()
      acc.passwordHash = hashPassword(temporaryPassword)
      acc.failedLoginAttempts = 0
      acc.sessionVersion = (acc.sessionVersion ?? 1) + 1

      // Revoke existing sessions for this organisation account inside the same flow
      const nowIso = new Date().toISOString()
      for (const s of db.sessions) {
        if (s.principalType === 'ORGANISATION_ACCOUNT' && s.organisationId === id && !s.revokedAt) {
          s.revokedAt = nowIso
        }
      }

      addAudit(db, {
        actor: active.superAdmin!.fullName,
        actorType: 'SUPER_ADMIN',
        action: `Regenerated password for organisation account ${acc.username} (old password invalidated, sessions revoked)`,
        resource: acc.accountCode,
        ip,
        userAgent,
        outcome: 'Success',
      })

      return {
        ok: true as const,
        account: sanitizeOrganisationAccount(acc),
        credentials: {
          organisationId: org.id,
          organisationName: org.name,
          orgCode: org.orgCode,
          contactName: org.contactName,
          email: org.email,
          phone: org.phone,
          accountId: acc.id,
          accountCode: acc.accountCode,
          username: acc.username,
          temporaryPassword,
          status: acc.status,
          loginUrl: '/login',
          dashboardUrl: `/org/${org.id}`,
        },
      }
    })

    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(result)
  }

  if (action === 'suspend' || action === 'reactivate') {
    const targetStatus = action === 'suspend' ? 'Suspended' : 'Active'
    const result = await withDbTransaction((db) => {
      const acc = (db.organisationAccounts ?? []).find((a) => a.organisationId === id)
      if (!acc) return { ok: false as const, status: 404, error: 'Organisation account not found.' }
      const before = acc.status
      acc.status = targetStatus
      if (targetStatus === 'Suspended') {
        acc.sessionVersion = (acc.sessionVersion ?? 1) + 1
        const nowIso = new Date().toISOString()
        for (const s of db.sessions) {
          if (s.principalType === 'ORGANISATION_ACCOUNT' && s.organisationId === id && !s.revokedAt) {
            s.revokedAt = nowIso
          }
        }
      }
      addAudit(db, {
        actor: active.superAdmin!.fullName,
        actorType: 'SUPER_ADMIN',
        action: `${action === 'suspend' ? 'Suspended' : 'Reactivated'} organisation account ${acc.username}`,
        resource: acc.accountCode,
        beforeValue: before,
        afterValue: targetStatus,
        ip,
        userAgent,
        outcome: 'Success',
      })
      return { ok: true as const, account: sanitizeOrganisationAccount(acc) }
    })

    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(result)
  }

  if (action === 'revoke_sessions') {
    const count = revokeAllOrganisationSessions(id)
    await withDbTransaction((db) => {
      const acc = (db.organisationAccounts ?? []).find((a) => a.organisationId === id)
      addAudit(db, {
        actor: active.superAdmin!.fullName,
        actorType: 'SUPER_ADMIN',
        action: `Revoked ${count} active session(s) for organisation account ${acc?.username ?? id}`,
        resource: acc?.accountCode ?? id,
        ip,
        userAgent,
        outcome: 'Success',
      })
    })
    return NextResponse.json({ ok: true, revokedCount: count })
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 })
}
