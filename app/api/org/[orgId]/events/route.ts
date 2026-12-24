import { NextResponse, type NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import type {
  CommandEvent,
  EventType,
  ReadinessStatus,
  TicketTypeRecord,
} from '@/lib/command-types'
import { getClientMeta, getSessionFromCookies } from '@/lib/server/auth'
import { generateEventCode } from '@/lib/server/crypto'
import { parseGoogleMapsCoordinates } from '@/lib/server/maps'
import { generateUniqueEventSlug } from '@/lib/server/publishing'
import { addAudit, withDbTransaction } from '@/lib/server/store'
import { ensureArrays } from '@/lib/server/ticketing-engine'

function combineDateTime(dateStr: string, timeStr: string, fallbackTime: string): Date | null {
  const d = dateStr.trim()
  if (!d) return null
  const t = (timeStr.trim() || fallbackTime).slice(0, 5)
  const parsed = new Date(`${d}T${t}:00`)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/**
 * Creates a new Event inside an Organisation's dedicated dashboard.
 * Supports explicit Event Start/End dates & times, separate Ticket Sales Period,
 * Google Maps location & coordinates, Expected Attendance vs. Estimated Venue Capacity,
 * and unlimited dynamic custom ticket categories.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ orgId: string }> },
) {
  const { orgId } = await context.params
  const active = await getSessionFromCookies()
  if (!active) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }
  if (
    active.principalType !== 'SUPER_ADMIN' &&
    !(active.principalType === 'ORGANISATION_ACCOUNT' && active.organisationAccount?.organisationId === orgId)
  ) {
    return NextResponse.json(
      { error: 'Forbidden. You can only create events for your own organisation.' },
      { status: 403 },
    )
  }

  const { ip, userAgent } = getClientMeta(req)

  try {
    const body = await req.json()
    const name = String(body?.name ?? '').trim()
    const category = String(body?.category ?? 'Business').trim()
    const eventType = (['Physical', 'Virtual', 'Hybrid'].includes(body?.eventType)
      ? body.eventType
      : 'Physical') as EventType
    const description = String(body?.description ?? '').trim()
    const poster = String(body?.poster ?? '/events/business-summit.png').trim() || '/events/business-summit.png'
    const websiteUrl = String(body?.websiteUrl ?? '').trim() || undefined

    // Explicit Event Start / End Dates & Times
    const startDate = String(body?.eventStartDate ?? body?.startDate ?? '').trim()
    const startTime = String(body?.eventStartTime ?? body?.startTime ?? '09:00').trim()
    const endDate = String(body?.eventEndDate ?? body?.endDate ?? startDate).trim()
    const endTime = String(body?.eventEndTime ?? body?.endTime ?? '17:00').trim()

    // Explicit Ticket Sales Opening / Closing Dates & Times
    const salesOpenDate = String(body?.salesOpenDate ?? body?.salesOpenAt ?? '').trim().slice(0, 10)
    const salesOpenTime = String(body?.salesOpenTime ?? '00:00').trim()
    const salesCloseDate = String(body?.salesCloseDate ?? body?.salesCloseAt ?? '').trim().slice(0, 10)
    const salesCloseTime = String(body?.salesCloseTime ?? '23:59').trim()

    if (!name) {
      return NextResponse.json({ error: 'Event name is required.' }, { status: 400 })
    }
    const venue = String(body?.venue ?? '').trim()
    if (!venue) {
      return NextResponse.json({ error: 'Venue name is required.' }, { status: 400 })
    }

    const startAt = combineDateTime(startDate, startTime, '09:00')
    if (!startAt) {
      return NextResponse.json(
        { error: 'Please provide a valid Event Start Date and Start Time.' },
        { status: 400 },
      )
    }
    const endAt = combineDateTime(endDate, endTime, '17:00')
    if (!endAt) {
      return NextResponse.json(
        { error: 'Please provide a valid Event End Date and End Time.' },
        { status: 400 },
      )
    }
    if (endAt.getTime() <= startAt.getTime()) {
      return NextResponse.json(
        { error: 'Event End date and time must be after the Event Start date and time.' },
        { status: 400 },
      )
    }

    const salesOpenAt = salesOpenDate
      ? combineDateTime(salesOpenDate, salesOpenTime, '00:00')
      : new Date()
    const salesCloseAt = salesCloseDate
      ? combineDateTime(salesCloseDate, salesCloseTime, '23:59')
      : endAt

    if (!salesOpenAt || !salesCloseAt) {
      return NextResponse.json(
        { error: 'Please provide valid Ticket Sales Opening and Closing dates and times.' },
        { status: 400 },
      )
    }
    if (salesCloseAt.getTime() <= salesOpenAt.getTime()) {
      return NextResponse.json(
        { error: 'Ticket Sales Closing date and time must be after the Ticket Sales Opening date and time.' },
        { status: 400 },
      )
    }

    // Venue & Google Maps Location
    const address = String(body?.address ?? '').trim()
    const city = String(body?.city ?? 'Port Harcourt').trim()
    const state = String(body?.state ?? 'Rivers State').trim()
    const country = String(body?.country ?? 'Nigeria').trim() || 'Nigeria'
    const locationDetails = String(body?.locationDetails ?? '').trim() || undefined
    const googleMapsUrl = String(body?.googleMapsUrl ?? '').trim() || undefined

    let latitude: number | null =
      body?.latitude !== undefined && body?.latitude !== null && body?.latitude !== ''
        ? Number(body.latitude)
        : null
    let longitude: number | null =
      body?.longitude !== undefined && body?.longitude !== null && body?.longitude !== ''
        ? Number(body.longitude)
        : null

    if ((latitude === null || longitude === null) && googleMapsUrl) {
      const parsed = parseGoogleMapsCoordinates(googleMapsUrl)
      if (parsed) {
        latitude = parsed.latitude
        longitude = parsed.longitude
      }
    }

    if (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) {
      return NextResponse.json({ error: 'Latitude must be between -90 and 90.' }, { status: 400 })
    }
    if (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
      return NextResponse.json({ error: 'Longitude must be between -180 and 180.' }, { status: 400 })
    }

    // Planning & Feasibility (Expected Attendance vs. Estimated Venue Capacity)
    const expectedAttendance = Math.max(0, Math.floor(Number(body?.expectedAttendance ?? 0)))
    const capacity = Math.max(1, Math.floor(Number(body?.capacity ?? (expectedAttendance || 500))))
    const readinessStatus = (['Draft', 'In Review', 'Feasible', 'Conditional', 'Ready', 'On Hold'].includes(
      body?.readinessStatus,
    )
      ? body.readinessStatus
      : 'In Review') as ReadinessStatus

    const contactName = String(body?.contactName ?? '').trim()
    const contactEmail = String(body?.contactEmail ?? '').trim().toLowerCase()
    const contactPhone = String(body?.contactPhone ?? '').trim()
    const contactResponsibility = String(body?.contactResponsibility ?? '').trim()
    const performedByStaff = String(body?.performedByStaff ?? '').trim() || undefined

    const initialTiers: Array<{
      name: string
      description?: string
      priceNgn: number
      capacity: number
      minPerOrder?: number
      perOrderLimit?: number
      salesOpenAt?: string
      salesCloseAt?: string
      allowOutsideOverallSales?: boolean
    }> = Array.isArray(body?.ticketTiers) ? body.ticketTiers : []

    // Validate dynamic ticket categories before mutating DB
    for (const tier of initialTiers) {
      const tierName = String(tier?.name ?? '').trim()
      if (!tierName) continue
      const priceNgn = Number(tier?.priceNgn ?? 0)
      const tierCap = Number(tier?.capacity ?? 0)
      const minQty = Number(tier?.minPerOrder ?? 1)
      const maxQty = Number(tier?.perOrderLimit ?? 6)

      if (!Number.isFinite(priceNgn) || priceNgn < 0) {
        return NextResponse.json(
          { error: `Ticket category "${tierName}" cannot have a negative price.` },
          { status: 400 },
        )
      }
      if (!Number.isFinite(tierCap) || tierCap < 1) {
        return NextResponse.json(
          { error: `Ticket category "${tierName}" must have an available quantity of at least 1.` },
          { status: 400 },
        )
      }
      if (!Number.isFinite(minQty) || minQty < 1 || !Number.isFinite(maxQty) || maxQty < minQty) {
        return NextResponse.json(
          { error: `Ticket category "${tierName}" has invalid min/max purchase quantities.` },
          { status: 400 },
        )
      }
      if (tier.salesOpenAt && tier.salesCloseAt) {
        const tOpen = new Date(tier.salesOpenAt).getTime()
        const tClose = new Date(tier.salesCloseAt).getTime()
        if (Number.isFinite(tOpen) && Number.isFinite(tClose) && tClose <= tOpen) {
          return NextResponse.json(
            { error: `Ticket category "${tierName}" closing date must be after its opening date.` },
            { status: 400 },
          )
        }
        if (!tier.allowOutsideOverallSales) {
          if (Number.isFinite(tOpen) && tOpen < salesOpenAt.getTime()) {
            return NextResponse.json(
              { error: `Ticket category "${tierName}" sales opening cannot be before the overall event sales opening.` },
              { status: 400 },
            )
          }
          if (Number.isFinite(tClose) && tClose > salesCloseAt.getTime()) {
            return NextResponse.json(
              { error: `Ticket category "${tierName}" sales closing cannot be after the overall event sales closing.` },
              { status: 400 },
            )
          }
        }
      }
    }

    const result = await withDbTransaction((db) => {
      ensureArrays(db)
      const org = (db.organisations ?? []).find((o) => o.id === orgId)
      if (!org) {
        return { ok: false as const, status: 404, error: 'Organisation not found.' }
      }

      const nowIso = new Date().toISOString()
      const eventId = `ev-${randomUUID().slice(0, 8)}`
      const eventCode = generateEventCode(db.events.length + 1)
      const slug = generateUniqueEventSlug(name, db.events, eventId)

      const event: CommandEvent = {
        id: eventId,
        eventCode,
        slug,
        publicationStatus: 'DRAFT',
        publishedAt: null,
        organisationId: org.id,
        clientId: org.id,
        name,
        description,
        category,
        poster,
        websiteUrl,
        eventType,
        visibility: 'Public',
        featuredOnHomepage: false,
        hiddenFromPublic: false,
        venue,
        address,
        city,
        state,
        country,
        locationDetails,
        googleMapsUrl,
        latitude,
        longitude,
        capacity,
        expectedAttendance: expectedAttendance || capacity,
        readinessStatus,
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
        salesOpenAt: salesOpenAt.toISOString(),
        salesCloseAt: salesCloseAt.toISOString(),
        timezone: String(body?.timezone || org.settings.timezone || 'Africa/Lagos'),
        status: 'Setup',
        operationsContactName: contactName || org.contactName,
        operationsContactEmail: contactEmail || org.email,
        operationsContactPhone: contactPhone || org.phone,
        designatedContact: {
          name: contactName || org.contactName,
          email: contactEmail || org.email,
          phone: contactPhone || org.phone,
          responsibility: contactResponsibility || 'Event Day Coordination',
        },
        createdAt: nowIso,
        updatedAt: nowIso,
      }

      db.events.unshift(event)

      const createdTiers: TicketTypeRecord[] = []
      initialTiers.forEach((tier, index) => {
        const tierName = String(tier?.name ?? '').trim()
        const tierCap = Math.floor(Number(tier?.capacity ?? 0))
        if (!tierName || tierCap <= 0) return
        const priceNgn = Math.max(0, Math.floor(Number(tier?.priceNgn ?? 0)))
        const minPerOrder = Math.max(1, Math.floor(Number(tier?.minPerOrder ?? 1)))
        const perOrderLimit = Math.max(minPerOrder, Math.min(50, Math.floor(Number(tier?.perOrderLimit ?? 6))))
        const record: TicketTypeRecord = {
          id: `tt-${randomUUID().slice(0, 8)}`,
          eventId,
          name: tierName,
          description: String(tier?.description ?? '').trim() || undefined,
          priceNgn,
          capacity: tierCap,
          sold: 0,
          reserved: 0,
          minPerOrder,
          perOrderLimit,
          sortOrder: index,
          published: true,
          salesOpenAt: tier?.salesOpenAt ? new Date(tier.salesOpenAt).toISOString() : event.salesOpenAt,
          salesCloseAt: tier?.salesCloseAt ? new Date(tier.salesCloseAt).toISOString() : event.salesCloseAt,
        }
        db.ticketTypes.push(record)
        createdTiers.push(record)
      })

      db.gates!.push({
        id: `gate-${randomUUID().slice(0, 8)}`,
        eventId,
        name: 'Main Gate',
        location: venue,
        active: true,
        createdAt: nowIso,
      })

      addAudit(db, {
        actor:
          active.superAdmin?.fullName ??
          active.organisationAccount?.username ??
          'Operations',
        actorType: active.principalType,
        performedByStaff,
        action: `Created event "${event.name}" (${event.eventCode}) under organisation ${org.orgCode} with ${createdTiers.length} ticket category/categories`,
        resource: `${org.orgCode} / ${event.eventCode}`,
        eventId: event.id,
        ip,
        userAgent,
        outcome: 'Success',
      })

      return { ok: true as const, event, ticketTypes: createdTiers }
    })

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }
    return NextResponse.json(result, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Could not create event.' }, { status: 500 })
  }
}
