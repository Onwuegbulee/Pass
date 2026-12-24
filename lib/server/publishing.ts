import type {
  CommandEvent,
  PassCommandDatabase,
  PublicationStatus,
  TicketTypeRecord,
} from '@/lib/command-types'
import { addAudit } from './store'

export const RESERVATION_TTL_MINUTES = 15

export function slugifyEventName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72) || 'pass-event'
}

export function generateUniqueEventSlug(
  name: string,
  existingEvents: Pick<CommandEvent, 'id' | 'slug'>[],
  excludeEventId?: string,
): string {
  const base = slugifyEventName(name)
  const taken = new Set(
    existingEvents
      .filter((e) => e.id !== excludeEventId && e.slug)
      .map((e) => e.slug!.toLowerCase()),
  )
  if (!taken.has(base)) return base
  let suffix = 2
  while (taken.has(`${base}-${suffix}`)) {
    suffix++
  }
  return `${base}-${suffix}`
}

export function getPublicEventUrl(slug: string, origin?: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || origin || '').replace(/\/$/, '')
  return base ? `${base}/events/${slug}` : `/events/${slug}`
}

export function validateEventReadyToPublish(
  event: CommandEvent,
  ticketTypes: TicketTypeRecord[],
): string[] {
  const errors: string[] = []
  if (!event.name?.trim()) errors.push('Event name is required.')
  if (!event.description?.trim()) errors.push('Event description is required.')
  if (!event.poster?.trim()) errors.push('Event banner or approved default artwork is required.')
  if (!event.startAt || Number.isNaN(new Date(event.startAt).getTime())) {
    errors.push('Valid event start date is required.')
  }
  if (!event.endAt || Number.isNaN(new Date(event.endAt).getTime())) {
    errors.push('Valid event end date is required.')
  }
  if (
    event.startAt &&
    event.endAt &&
    new Date(event.endAt).getTime() < new Date(event.startAt).getTime()
  ) {
    errors.push('Event end date must be after the start date.')
  }
  if (!event.venue?.trim()) errors.push('Venue name is required.')
  if (!event.salesOpenAt || !event.salesCloseAt) {
    errors.push('Overall ticket sales opening and closing dates are required.')
  }
  const tiers = ticketTypes.filter((t) => t.eventId === event.id)
  if (tiers.length === 0) {
    errors.push('At least one ticket category is required before publishing.')
  } else {
    for (const t of tiers) {
      if (!t.name?.trim()) errors.push('Every ticket category must have a name.')
      if (t.priceNgn < 0 || !Number.isFinite(t.priceNgn)) {
        errors.push(`Ticket category "${t.name}" has an invalid price.`)
      }
      if (t.capacity <= 0 || !Number.isFinite(t.capacity)) {
        errors.push(`Ticket category "${t.name}" must have a positive quantity.`)
      }
    }
  }
  return errors
}

const ALLOWED_TRANSITIONS: Record<PublicationStatus, PublicationStatus[]> = {
  DRAFT: ['READY_TO_PUBLISH', 'PUBLISHED', 'CANCELLED'],
  READY_TO_PUBLISH: ['DRAFT', 'PUBLISHED', 'CANCELLED'],
  PUBLISHED: ['SALES_OPEN', 'SALES_CLOSED', 'UNPUBLISHED', 'CANCELLED'],
  SALES_OPEN: ['SALES_CLOSED', 'SOLD_OUT', 'UNPUBLISHED', 'CANCELLED'],
  SALES_CLOSED: ['SALES_OPEN', 'UNPUBLISHED', 'CANCELLED'],
  SOLD_OUT: ['SALES_OPEN', 'SALES_CLOSED', 'UNPUBLISHED', 'CANCELLED'],
  UNPUBLISHED: ['READY_TO_PUBLISH', 'PUBLISHED', 'CANCELLED'],
  CANCELLED: ['UNPUBLISHED'],
}

export function transitionEventPublicationInDb(
  db: PassCommandDatabase,
  params: {
    eventId: string
    targetStatus: PublicationStatus
    actor: string
    actorType: 'SUPER_ADMIN' | 'ORGANISATION_ACCOUNT' | 'EVENT_ACCOUNT'
    performedByStaff?: string
    now?: Date
  },
):
  | { ok: true; event: CommandEvent; missing?: undefined }
  | { ok: false; status: number; error: string; missing?: string[] } {
  const now = params.now ?? new Date()
  const event = db.events.find((e) => e.id === params.eventId)
  if (!event) return { ok: false, status: 404, error: 'Event not found.' }

  const current: PublicationStatus = event.publicationStatus ?? 'DRAFT'
  if (current === params.targetStatus) {
    return { ok: true, event }
  }

  const allowed = ALLOWED_TRANSITIONS[current] ?? []
  if (!allowed.includes(params.targetStatus)) {
    return {
      ok: false,
      status: 400,
      error: `Cannot transition event publication status from ${current} to ${params.targetStatus}.`,
    }
  }

  if (params.targetStatus === 'PUBLISHED' || params.targetStatus === 'READY_TO_PUBLISH') {
    const missing = validateEventReadyToPublish(event, db.ticketTypes)
    if (missing.length > 0) {
      return {
        ok: false,
        status: 400,
        error: `Event is missing required information before publishing: ${missing[0]}`,
        missing,
      }
    }
    if (!event.slug) {
      event.slug = generateUniqueEventSlug(event.name, db.events, event.id)
    }
    if (params.targetStatus === 'PUBLISHED') {
      event.publishedAt = event.publishedAt || now.toISOString()
      event.status = 'Published'
    }
  }

  if (params.targetStatus === 'SALES_OPEN') {
    const salesOpenTime = new Date(event.salesOpenAt).getTime()
    if (Number.isFinite(salesOpenTime) && now.getTime() < salesOpenTime) {
      return {
        ok: false,
        status: 400,
        error: `Cannot open ticket sales before the configured opening time (${new Date(event.salesOpenAt).toLocaleString()}).`,
      }
    }
    const salesCloseTime = new Date(event.salesCloseAt).getTime()
    if (Number.isFinite(salesCloseTime) && now.getTime() > salesCloseTime) {
      return {
        ok: false,
        status: 400,
        error: 'Cannot open ticket sales because the configured sales closing date has already passed.',
      }
    }
    event.status = 'On Sale'
  }

  if (params.targetStatus === 'SALES_CLOSED') {
    event.status = 'Published'
  }
  if (params.targetStatus === 'UNPUBLISHED') {
    event.hiddenFromPublic = true
  }
  if (params.targetStatus === 'PUBLISHED' || params.targetStatus === 'SALES_OPEN') {
    event.hiddenFromPublic = false
  }
  if (params.targetStatus === 'CANCELLED') {
    event.status = 'Cancelled'
  }

  event.publicationStatus = params.targetStatus
  event.updatedAt = now.toISOString()

  addAudit(db, {
    actor: params.actor,
    actorType: params.actorType,
    performedByStaff: params.performedByStaff,
    action: `Publication status changed: ${current} → ${params.targetStatus}`,
    resource: `${event.eventCode} (${event.slug ?? 'no-slug'})`,
    eventId: event.id,
    beforeValue: current,
    afterValue: params.targetStatus,
    ip: '127.0.0.1',
    userAgent: 'PASS Publishing Engine',
    outcome: 'Success',
  })

  return { ok: true, event }
}

/**
 * Releases reserved inventory for any Pending orders whose checkout reservation TTL has expired.
 * Never deletes orders or financial records; marks expired orders as `Expired`.
 */
export function releaseExpiredReservationsInDb(db: PassCommandDatabase, now: Date = new Date()): number {
  let releasedOrders = 0
  const nowMs = now.getTime()
  for (const order of db.orders) {
    if (order.status !== 'Pending') continue
    if (!order.expiresAt) continue
    const expiresMs = new Date(order.expiresAt).getTime()
    if (!Number.isFinite(expiresMs) || expiresMs > nowMs) continue

    const tier = db.ticketTypes.find(
      (t) => t.eventId === order.eventId && t.name === order.ticketTypeName,
    )
    if (tier) {
      tier.reserved = Math.max(0, (tier.reserved ?? 0) - order.quantity)
    }
    order.status = 'Expired'
    releasedOrders++
  }
  return releasedOrders
}
