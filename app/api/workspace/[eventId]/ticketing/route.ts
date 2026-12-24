import { NextResponse, type NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import { getSessionFromCookies } from '@/lib/server/auth'
import { readDb, withDbTransaction, addAudit } from '@/lib/server/store'
import { createOrderAndReserveInDb, ensureArrays } from '@/lib/server/ticketing-engine'

async function authorizeEventAccess(eventId: string) {
  const active = await getSessionFromCookies()
  if (!active) return { ok: false as const, status: 401, error: 'Authentication required.' }
  if (active.principalType === 'EVENT_ACCOUNT' && active.eventAccount?.eventId !== eventId) {
    return { ok: false as const, status: 403, error: 'Forbidden. Cross-event access denied.' }
  }
  if (active.principalType === 'ORGANISATION_ACCOUNT') {
    const db = readDb()
    const ev = db.events.find((e) => e.id === eventId)
    if (!ev || ev.organisationId !== active.organisationAccount?.organisationId) {
      return { ok: false as const, status: 403, error: 'Forbidden. Cross-organisation access denied.' }
    }
  }
  return { ok: true as const, active }
}

export async function POST(req: NextRequest, context: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await context.params
  const auth = await authorizeEventAccess(eventId)
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json()
  const action = String(body?.action ?? '')
  const performedByStaff = String(body?.performedByStaff ?? '').trim() || undefined

  if (action === 'toggle_publish') {
    const tierId = String(body?.ticketTypeId ?? '').trim()
    const published = Boolean(body?.published)
    const res = await withDbTransaction((db) => {
      const tier = db.ticketTypes.find((t) => t.id === tierId && t.eventId === eventId)
      if (!tier) return { ok: false as const, status: 404, error: 'Ticket category not found.' }
      tier.published = published
      addAudit(db, {
        actor: auth.active.superAdmin?.fullName ?? auth.active.eventAccount?.loginIdentifier ?? 'Operations',
        actorType: auth.active.principalType,
        performedByStaff,
        action: `${published ? 'Published' : 'Unpublished'} ticket category ${tier.name}`,
        resource: tier.id,
        eventId,
        ip: '127.0.0.1',
        userAgent: 'PASS Operations',
        outcome: 'Success',
      })
      return { ok: true as const, tier }
    })
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status })
    return NextResponse.json(res)
  }

  if (action === 'create_tier') {
    const name = String(body?.name ?? '').trim()
    const priceNgn = Math.max(0, Math.floor(Number(body?.priceNgn ?? 0)))
    const capacity = Math.floor(Number(body?.capacity ?? 0))
    const perOrderLimit = Math.max(1, Math.min(20, Math.floor(Number(body?.perOrderLimit ?? 6))))
    if (!name || capacity <= 0) {
      return NextResponse.json({ error: 'Ticket category name and positive capacity are required.' }, { status: 400 })
    }

    const result = await withDbTransaction((db) => {
      ensureArrays(db)
      const event = db.events.find((e) => e.id === eventId)
      if (!event) return { ok: false as const, status: 404, error: 'Event not found.' }
      const tier = {
        id: `tt-${randomUUID().slice(0, 8)}`,
        eventId,
        name,
        priceNgn,
        capacity,
        sold: 0,
        reserved: 0,
        perOrderLimit,
        published: true,
        salesOpenAt: String(body?.salesOpenAt || event.salesOpenAt),
        salesCloseAt: String(body?.salesCloseAt || event.salesCloseAt),
      }
      db.ticketTypes.push(tier)
      addAudit(db, {
        actor: auth.active.superAdmin?.fullName ?? auth.active.eventAccount?.loginIdentifier ?? 'Operations',
        actorType: auth.active.principalType,
        action: `Created ticket category ${tier.name} (₦${tier.priceNgn}, cap ${tier.capacity})`,
        resource: tier.id,
        eventId,
        ip: '127.0.0.1',
        userAgent: 'PASS Operations',
        outcome: 'Success',
      })
      return { ok: true as const, tier }
    })

    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json({ ok: true, tier: result.tier }, { status: 201 })
  }

  if (action === 'create_order') {
    const customerName = String(body?.customerName ?? '').trim()
    const customerEmail = String(body?.customerEmail ?? '').trim().toLowerCase()
    const ticketTypeId = String(body?.ticketTypeId ?? '').trim()
    const quantity = Number(body?.quantity ?? 1)
    if (!customerName || !customerEmail.includes('@') || !ticketTypeId) {
      return NextResponse.json({ error: 'Customer name, valid email, and ticket category are required.' }, { status: 400 })
    }

    const result = await withDbTransaction((db) =>
      createOrderAndReserveInDb(db, {
        eventId,
        ticketTypeId,
        quantity,
        customerName,
        customerEmail,
      }),
    )

    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(result, { status: 201 })
  }

  return NextResponse.json({ error: 'Unknown ticketing action.' }, { status: 400 })
}
