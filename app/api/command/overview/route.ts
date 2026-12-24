import { NextResponse } from 'next/server'
import {
  getSessionFromCookies,
  sanitizeEventAccount,
  sanitizeOrganisationAccount,
  sanitizeSuperAdmin,
} from '@/lib/server/auth'
import { readDb } from '@/lib/server/store'

export async function GET() {
  const active = await getSessionFromCookies()
  if (
    !active ||
    active.principalType !== 'SUPER_ADMIN' ||
    !active.superAdmin?.permissions?.includes('SUPER_ADMIN')
  ) {
    return NextResponse.json({ error: 'Unauthorised. SUPER_ADMIN permission required.' }, { status: 401 })
  }
  if (active.superAdmin.mustChangePassword) {
    return NextResponse.json(
      { error: 'Password change required before accessing PASS Command.', mustChangePassword: true },
      { status: 403 },
    )
  }

  const db = readDb()

  const totalTicketsSold = db.ticketTypes.reduce((sum, t) => sum + t.sold, 0)
  const grossTicketRevenue = db.ticketTypes.reduce((sum, t) => sum + t.sold * t.priceNgn, 0)
  const totalCheckIns = db.attendees.filter((a) => a.checkedIn).length
  const pendingSettlements = db.settlements.filter((s) => s.status !== 'Paid').length

  const kpis = {
    totalEvents: db.events.length,
    activeEvents: db.events.filter((e) => ['On Sale', 'Live', 'Published'].includes(e.status)).length,
    upcomingEvents: db.events.filter((e) => ['Created', 'Setup', 'Pending Publication', 'Published', 'On Sale'].includes(e.status)).length,
    liveEvents: db.events.filter((e) => e.status === 'Live').length,
    completedEvents: db.events.filter((e) => e.status === 'Completed').length,
    totalTicketsSold,
    grossTicketRevenue,
    totalTransactions: db.payments.length,
    totalAttendees: db.attendees.length,
    totalCheckIns,
    activeEventAccounts: db.eventAccounts.filter((a) => a.status === 'Active').length,
    totalOrganisations: (db.organisations ?? []).length,
    activeOrganisationAccounts: (db.organisationAccounts ?? []).filter((a) => a.status === 'Active').length,
    pendingSettlements,
  }

  return NextResponse.json({
    kpis,
    superAdmin: active.superAdmin ? sanitizeSuperAdmin(active.superAdmin) : null,
    sessions: db.sessions
      .filter((s) => s.principalType === 'SUPER_ADMIN' && s.principalId === active.superAdmin?.id && !s.revokedAt)
      .map((s) => ({
        id: s.id,
        createdAt: s.createdAt,
        lastActiveAt: s.lastActiveAt,
        expiresAt: s.expiresAt,
        ip: s.ip,
        userAgent: s.userAgent,
        isCurrent: s.id === active.session.id,
      })),
    organisations: db.organisations ?? [],
    organisationAccounts: (db.organisationAccounts ?? []).map(sanitizeOrganisationAccount),
    clientRecords: db.clientRecords,
    events: db.events,
    eventAccounts: db.eventAccounts.map(sanitizeEventAccount),
    eventWorkspaces: db.eventWorkspaces,
    eventInvitations: db.eventInvitations.map((inv) => ({
      id: inv.id,
      eventId: inv.eventId,
      accountId: inv.accountId,
      sentToEmail: inv.sentToEmail,
      createdAt: inv.createdAt,
      expiresAt: inv.expiresAt,
      usedAt: inv.usedAt,
      revokedAt: inv.revokedAt,
      devPreviewUrl:
        process.env.NODE_ENV !== 'production' && inv.devPreviewToken && !inv.usedAt && !inv.revokedAt
          ? `/activate/${inv.devPreviewToken}`
          : undefined,
    })),
    monitoringTokens: db.eventMonitoringTokens.map((m) => ({
      id: m.id,
      eventId: m.eventId,
      title: m.title,
      visibility: m.visibility,
      passwordProtected: Boolean(m.passwordHash),
      expiresAt: m.expiresAt,
      revokedAt: m.revokedAt,
      createdBy: m.createdBy,
      createdAt: m.createdAt,
      viewCount: m.viewCount,
      devPreviewUrl:
        process.env.NODE_ENV !== 'production' && m.devPreviewToken && !m.revokedAt
          ? `/monitor/${m.devPreviewToken}`
          : undefined,
    })),
    ticketTypes: db.ticketTypes,
    orders: db.orders,
    payments: db.payments,
    refunds: db.refunds,
    attendees: db.attendees,
    settlements: db.settlements,
    enquiries: db.enquiries,
    publicPlatform: db.publicPlatform,
    notifications: db.notifications,
    auditLogs: db.auditLogs,
    platformSettings: db.platformSettings,
    systemHealth: db.systemHealth,
    gatewayLogs: db.gatewayLogs,
  })
}
