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
import { addAudit, withDbTransaction } from '@/lib/server/store'
import { ensureArrays } from '@/lib/server/ticketing-engine'

/**
 * Creates a new Event inside an Organisation's dedicated dashboard.
 * Automatically associates the event with the organisation and creates
 * any initial ticket categories through the ticketing engine.
 * Designated event contacts do NOT become PASS login accounts.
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

    const startDate = String(body?.startDate ?? '').trim()
    const startTime = String(body?.startTime ?? '09:00').trim()
    const endDate = String(body?.endDate ?? startDate).trim()
    const endTime = String(body?.endTime ?? '17:00').trim()
    const salesOpenAt = String(body?.salesOpenAt ?? new Date().toISOString().slice(0, 10)).trim()
    const salesCloseAt = String(body?.salesCloseAt ?? endDate).trim()

    const venue = String(body?.venue ?? '').trim()
    const address = String(body?.address ?? '').trim()
    const city = String(body?.city ?? 'Port Harcourt').trim()
    const state = String(body?.state ?? 'Rivers State').trim()
    const locationDetails = String(body?.locationDetails ?? '').trim() || undefined

    const expectedAttendance = Math.max(0, Number(body?.expectedAttendance ?? 0))
    const capacity = Math.max(1, Number(body?.capacity ?? (expectedAttendance || 500)))
    const objectives = String(body?.objectives ?? '').trim() || undefined
    const requirements = String(body?.requirements ?? '').trim() || undefined
    const operationalRequirements = String(body?.operationalRequirements ?? '').trim() || undefined
    const feasibilityAssessment = String(body?.feasibilityAssessment ?? '').trim() || undefined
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
      priceNgn: number
      capacity: number
      perOrderLimit?: number
      salesOpenAt?: string
      salesCloseAt?: string
    }> = Array.isArray(body?.ticketTiers) ? body.ticketTiers : []

    if (!name || !venue || !startDate) {
      return NextResponse.json(
        { error: 'Event name, venue name, and start date are required.' },
        { status: 400 },
      )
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

      const startAtIso = new Date(`${startDate}T${startTime}:00`).toISOString()
      const endAtIso = new Date(`${endDate}T${endTime}:00`).toISOString()

      const event: CommandEvent = {
        id: eventId,
        eventCode,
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
        country: 'Nigeria',
        locationDetails,
        capacity,
        expectedAttendance: expectedAttendance || capacity,
        objectives,
        requirements,
        operationalRequirements,
        feasibilityAssessment,
        readinessStatus,
        startAt: startAtIso,
        endAt: endAtIso,
        salesOpenAt: new Date(`${salesOpenAt}T00:00:00`).toISOString(),
        salesCloseAt: new Date(`${salesCloseAt}T23:59:59`).toISOString(),
        timezone: org.settings.timezone || 'Africa/Lagos',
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

      // Create initial ticket categories through the ticketing engine
      const createdTiers: TicketTypeRecord[] = []
      for (const tier of initialTiers) {
        const tierName = String(tier?.name ?? '').trim()
        const tierCap = Math.floor(Number(tier?.capacity ?? 0))
        if (!tierName || tierCap <= 0) continue
        const priceNgn = Math.max(0, Math.floor(Number(tier?.priceNgn ?? 0)))
        const record: TicketTypeRecord = {
          id: `tt-${randomUUID().slice(0, 8)}`,
          eventId,
          name: tierName,
          priceNgn,
          capacity: tierCap,
          sold: 0,
          reserved: 0,
          perOrderLimit: Math.max(1, Math.min(20, Math.floor(Number(tier?.perOrderLimit ?? 6)))),
          published: true,
          salesOpenAt: tier?.salesOpenAt ? String(tier.salesOpenAt) : event.salesOpenAt,
          salesCloseAt: tier?.salesCloseAt ? String(tier.salesCloseAt) : event.salesCloseAt,
        }
        db.ticketTypes.push(record)
        createdTiers.push(record)
      }

      // Ensure at least one default Main Gate for check-in operations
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
        action: `Created event "${event.name}" (${event.eventCode}) under organisation ${org.orgCode} with ${createdTiers.length} ticket tier(s)`,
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
