import { NextResponse, type NextRequest } from 'next/server'
import { getClientMeta, getSessionFromCookies, sanitizeEventAccount } from '@/lib/server/auth'
import { generateTemporaryPassword, hashPassword } from '@/lib/server/crypto'
import { addAudit, withDbTransaction } from '@/lib/server/store'

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const active = await getSessionFromCookies()
  if (!active || active.principalType !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  const { id } = await context.params
  const body = await req.json()
  const action = String(body?.action ?? '')
  const { ip, userAgent } = getClientMeta(req)
  const nowIso = new Date().toISOString()

  const result = await withDbTransaction((db) => {
    const account = db.eventAccounts.find((a) => a.id === id)
    if (!account) return { ok: false as const, status: 404, error: 'Event account not found.' }

    const event = db.events.find((e) => e.id === account.eventId)
    const client = event ? db.clientRecords.find((c) => c.id === event.clientId) : undefined
    const workspace = db.eventWorkspaces.find((w) => w.eventId === account.eventId)
    let temporaryPassword: string | undefined
    let message = 'Account updated.'

    if (action === 'activate') {
      account.status = 'Active'
      if (workspace) workspace.status = 'Active'
      message = 'Event account activated.'
    } else if (action === 'suspend') {
      account.status = 'Suspended'
      if (workspace) workspace.status = 'Suspended'
      for (const s of db.sessions) {
        if (s.principalType === 'EVENT_ACCOUNT' && s.principalId === account.id && !s.revokedAt) {
          s.revokedAt = nowIso
        }
      }
      message = 'Event account suspended and active sessions revoked.'
    } else if (action === 'disable') {
      account.status = 'Disabled'
      if (workspace) workspace.status = 'Archived'
      for (const s of db.sessions) {
        if (s.principalType === 'EVENT_ACCOUNT' && s.principalId === account.id && !s.revokedAt) {
          s.revokedAt = nowIso
        }
      }
      message = 'Event account disabled and active sessions revoked.'
    } else if (action === 'revoke_sessions') {
      let revoked = 0
      for (const s of db.sessions) {
        if (s.principalType === 'EVENT_ACCOUNT' && s.principalId === account.id && !s.revokedAt) {
          s.revokedAt = nowIso
          revoked++
        }
      }
      message = `Revoked ${revoked} active session(s).`
    } else if (action === 'regenerate_password' || action === 'reset_credentials') {
      temporaryPassword = generateTemporaryPassword()
      account.passwordHash = hashPassword(temporaryPassword)
      account.failedLoginAttempts = 0
      account.status = 'Active'
      if (workspace && workspace.status === 'Suspended') workspace.status = 'Active'
      // Revoke all existing sessions so old password/sessions stop working immediately
      for (const s of db.sessions) {
        if (s.principalType === 'EVENT_ACCOUNT' && s.principalId === account.id && !s.revokedAt) {
          s.revokedAt = nowIso
        }
      }
      message = 'Temporary password regenerated. Previous password invalidated and active sessions revoked.'
    } else {
      return { ok: false as const, status: 400, error: 'Unknown account action.' }
    }

    addAudit(db, {
      actor: active.superAdmin?.fullName ?? 'Super Admin',
      actorType: 'SUPER_ADMIN',
      action: `Event Account action: ${action}`,
      resource: account.accountCode,
      eventId: account.eventId,
      afterValue: `Status: ${account.status}${temporaryPassword ? ' | Password regenerated' : ''}`,
      ip,
      userAgent,
      outcome: 'Success',
    })

    return {
      ok: true as const,
      message,
      account: sanitizeEventAccount(account),
      credentials: temporaryPassword
        ? {
            eventName: event?.name ?? 'Event',
            eventCode: event?.eventCode ?? account.eventId,
            organiserName: client?.name ?? 'Client',
            organiserEmail: client?.email ?? '',
            accountId: account.id,
            accountCode: account.accountCode,
            username: account.loginIdentifier,
            temporaryPassword,
            loginUrl: '/login',
            status: account.status,
          }
        : undefined,
    }
  })

  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json(result)
}
