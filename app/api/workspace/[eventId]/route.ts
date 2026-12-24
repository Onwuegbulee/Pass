import { NextResponse, type NextRequest } from 'next/server'
import { getClientMeta, getSessionFromCookies, sanitizeEventAccount } from '@/lib/server/auth'
import { addAudit, readDb, writeDb } from '@/lib/server/store'
import { computeEventFinance } from '@/lib/server/ticketing-engine'

/**
 * STRICT EVENT-LEVEL ISOLATION:
 * - An Event Account session can ONLY access its own `eventId`.
 * - Super Admin can administratively access any event workspace without needing its password (recorded in AuditLogs).
 */
export async function GET(req: NextRequest, context: { params: Promise<{ eventId: string }> }) {
  const active = await getSessionFromCookies()
  if (!active) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  const { eventId } = await context.params
  if (active.principalType === 'EVENT_ACCOUNT' && active.eventAccount?.eventId !== eventId) {
    const db = readDb()
    const { ip, userAgent } = getClientMeta(req)
    addAudit(db, {
      actor: active.eventAccount?.loginIdentifier ?? 'Unknown',
      actorType: 'EVENT_ACCOUNT',
      action: 'Blocked cross-event workspace access attempt',
      resource: `Workspace:${eventId}`,
      eventId: active.eventAccount?.eventId,
      ip,
      userAgent,
      outcome: 'Blocked',
    })
    writeDb(db)
    return NextResponse.json({ error: 'Forbidden. Cross-event workspace access is strictly denied.' }, { status: 403 })
  }

  const db = readDb()
  const event = db.events.find((e) => e.id === eventId)
  if (!event) return NextResponse.json({ error: 'Event workspace not found.' }, { status: 404 })

  const account = db.eventAccounts.find((a) => a.eventId === eventId)
  const workspace = db.eventWorkspaces.find((w) => w.eventId === eventId)
  const client = db.clientRecords.find((c) => c.id === event.clientId)

  if (active.principalType === 'SUPER_ADMIN') {
    const { ip, userAgent } = getClientMeta(req)
    addAudit(db, {
      actor: active.superAdmin?.fullName ?? 'Super Admin',
      actorType: 'SUPER_ADMIN',
      action: 'Administratively opened PASS Operations workspace',
      resource: `${event.eventCode} (${event.name})`,
      eventId: event.id,
      ip,
      userAgent,
      outcome: 'Success',
    })
    writeDb(db)
  }

  return NextResponse.json({
    accessMode: active.principalType === 'SUPER_ADMIN' ? 'SUPER_ADMIN_OVERRIDE' : 'EVENT_ACCOUNT',
    event,
    client,
    account: account ? sanitizeEventAccount(account) : null,
    workspace,
    ticketTypes: db.ticketTypes.filter((t) => t.eventId === eventId),
    tickets: (db.tickets ?? []).filter((t) => t.eventId === eventId),
    gates: (db.gates ?? []).filter((g) => g.eventId === eventId),
    checkIns: (db.checkIns ?? []).filter((c) => c.eventId === eventId),
    disputes: (db.disputes ?? []).filter((d) => d.eventId === eventId),
    orders: db.orders.filter((o) => o.eventId === eventId),
    payments: db.payments.filter((p) => p.eventId === eventId),
    refunds: db.refunds.filter((r) => r.eventId === eventId),
    attendees: db.attendees.filter((a) => a.eventId === eventId),
    settlements: db.settlements.filter((s) => s.eventId === eventId),
    finance: computeEventFinance(db, eventId),
    auditLogs: db.auditLogs.filter((l) => l.eventId === eventId),
  })
}
