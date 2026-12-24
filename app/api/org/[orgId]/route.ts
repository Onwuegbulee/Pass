import { NextResponse, type NextRequest } from 'next/server'
import {
  getClientMeta,
  getSessionFromCookies,
  sanitizeOrganisationAccount,
} from '@/lib/server/auth'
import { addAudit, readDb, withDbTransaction } from '@/lib/server/store'
import { computeEventFinance, ensureArrays } from '@/lib/server/ticketing-engine'

async function authorizeOrganisationAccess(orgId: string, req: NextRequest) {
  const active = await getSessionFromCookies()
  if (!active) {
    return { ok: false as const, status: 401, error: 'Authentication required.' }
  }
  if (active.principalType === 'SUPER_ADMIN') {
    return { ok: true as const, active, isSuperAdmin: true }
  }
  if (
    active.principalType === 'ORGANISATION_ACCOUNT' &&
    active.organisationAccount?.organisationId === orgId
  ) {
    return { ok: true as const, active, isSuperAdmin: false }
  }

  const { ip, userAgent } = getClientMeta(req)
  await withDbTransaction((db) => {
    addAudit(db, {
      actor:
        active.organisationAccount?.username ??
        active.eventAccount?.loginIdentifier ??
        'unknown',
      actorType: active.principalType,
      action: `Blocked cross-organisation access attempt to org ${orgId}`,
      resource: `Organisation:${orgId}`,
      ip,
      userAgent,
      outcome: 'Blocked',
    })
  })
  return {
    ok: false as const,
    status: 403,
    error: 'Forbidden. You can only access your own organisation dashboard.',
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ orgId: string }> },
) {
  const { orgId } = await context.params
  const auth = await authorizeOrganisationAccess(orgId, req)
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const db = readDb()
  ensureArrays(db)
  const organisation = (db.organisations ?? []).find((o) => o.id === orgId)
  if (!organisation) {
    return NextResponse.json({ error: 'Organisation not found.' }, { status: 404 })
  }

  const account = (db.organisationAccounts ?? []).find((a) => a.organisationId === orgId)
  const events = db.events.filter((e) => e.organisationId === orgId)
  const eventIds = new Set(events.map((e) => e.id))

  const ticketTypes = db.ticketTypes.filter((t) => eventIds.has(t.eventId))
  const tickets = (db.tickets ?? []).filter((t) => eventIds.has(t.eventId))
  const orders = db.orders.filter((o) => eventIds.has(o.eventId))
  const payments = db.payments.filter((p) => eventIds.has(p.eventId))
  const refunds = db.refunds.filter((r) => eventIds.has(r.eventId))
  const attendees = db.attendees.filter((a) => eventIds.has(a.eventId))
  const gates = (db.gates ?? []).filter((g) => eventIds.has(g.eventId))
  const checkIns = (db.checkIns ?? []).filter((c) => eventIds.has(c.eventId))
  const disputes = (db.disputes ?? []).filter((d) => eventIds.has(d.eventId))
  const settlements = db.settlements.filter((s) => eventIds.has(s.eventId))
  const activityLogs = db.auditLogs.filter(
    (l) => (l.eventId && eventIds.has(l.eventId)) || l.resource.includes(organisation.orgCode),
  )

  const financeByEvent = Object.fromEntries(
    events.map((e) => [e.id, computeEventFinance(db, e.id)]),
  )

  const totals = {
    totalEvents: events.length,
    liveEvents: events.filter((e) => e.status === 'Live').length,
    ticketsSold: ticketTypes.reduce((sum, t) => sum + t.sold, 0),
    ticketsCapacity: ticketTypes.reduce((sum, t) => sum + t.capacity, 0),
    grossRevenueNgn: Object.values(financeByEvent).reduce((sum, f) => sum + f.grossSalesNgn, 0),
    netRevenueNgn: Object.values(financeByEvent).reduce((sum, f) => sum + f.netRevenueNgn, 0),
    totalOrders: orders.length,
    totalAttendees: attendees.length,
    totalCheckIns: attendees.filter((a) => a.checkedIn).length + checkIns.length,
    openDisputes: disputes.filter((d) => d.status === 'Open' || d.status === 'Investigating').length,
    totalRefundsNgn: refunds.reduce((sum, r) => sum + r.amountNgn, 0),
  }

  const notifications = [
    ...disputes
      .filter((d) => d.status === 'Open')
      .map((d) => ({
        id: `n-disp-${d.id}`,
        title: `Open Dispute: ${d.reference}`,
        body: d.subject,
        createdAt: d.createdAt,
        level: 'warning' as const,
      })),
    ...refunds
      .filter((r) => r.status === 'Pending Review')
      .map((r) => ({
        id: `n-rfd-${r.id}`,
        title: `Pending Refund: ${r.reference}`,
        body: `${r.customerName} — ₦${r.amountNgn.toLocaleString()}`,
        createdAt: r.createdAt,
        level: 'info' as const,
      })),
  ]

  return NextResponse.json({
    organisation,
    account: account ? sanitizeOrganisationAccount(account) : null,
    isSuperAdminOverride: auth.isSuperAdmin,
    totals,
    events,
    ticketTypes,
    tickets,
    orders,
    payments,
    refunds,
    attendees,
    gates,
    checkIns,
    disputes,
    settlements,
    financeByEvent,
    notifications,
    activityLogs,
  })
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ orgId: string }> },
) {
  const { orgId } = await context.params
  const auth = await authorizeOrganisationAccess(orgId, req)
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const { ip, userAgent } = getClientMeta(req)
  const body = await req.json()
  const performedByStaff = String(body?.performedByStaff ?? '').trim() || undefined

  const result = await withDbTransaction((db) => {
    const org = (db.organisations ?? []).find((o) => o.id === orgId)
    if (!org) return { ok: false as const, status: 404, error: 'Organisation not found.' }

    if (body?.contactName) org.contactName = String(body.contactName).trim()
    if (body?.phone) org.phone = String(body.phone).trim()
    if (body?.settings && typeof body.settings === 'object') {
      org.settings = {
        ...org.settings,
        timezone: String(body.settings.timezone ?? org.settings.timezone),
        notifyOnOrder: Boolean(body.settings.notifyOnOrder ?? org.settings.notifyOnOrder),
        notifyOnDispute: Boolean(body.settings.notifyOnDispute ?? org.settings.notifyOnDispute),
        notifyOnRefund: Boolean(body.settings.notifyOnRefund ?? org.settings.notifyOnRefund),
        internalNotes: String(body.settings.internalNotes ?? org.settings.internalNotes),
      }
    }
    org.updatedAt = new Date().toISOString()

    addAudit(db, {
      actor: auth.active.superAdmin?.fullName ?? auth.active.organisationAccount?.username ?? 'Operations',
      actorType: auth.active.principalType,
      performedByStaff,
      action: `Updated organisation profile/settings for ${org.orgCode}`,
      resource: org.orgCode,
      ip,
      userAgent,
      outcome: 'Success',
    })

    return { ok: true as const, organisation: org }
  })

  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json(result)
}
