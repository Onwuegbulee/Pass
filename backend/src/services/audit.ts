import { randomUUID } from 'node:crypto'
import { prisma } from '../lib/prisma'

export async function writeAuditLog(entry: {
  actor: string
  actorType: string
  performedByStaff?: string
  action: string
  resource: string
  eventId?: string
  beforeValue?: string
  afterValue?: string
  ip?: string
  userAgent?: string
  outcome: 'Success' | 'Failed' | 'Blocked'
}) {
  const reference = `AUD-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`
  await prisma.auditLog.create({
    data: {
      reference,
      actor: entry.actor,
      actorType: entry.actorType,
      performedByStaff: entry.performedByStaff,
      action: entry.action,
      resource: entry.resource,
      eventId: entry.eventId,
      beforeValue: entry.beforeValue,
      afterValue: entry.afterValue,
      ip: entry.ip || 'unknown',
      userAgent: (entry.userAgent || 'unknown').slice(0, 120),
      outcome: entry.outcome,
    },
  }).catch((err) => {
    console.error('[PASS audit error]', err instanceof Error ? err.message : 'unknown')
  })
}
