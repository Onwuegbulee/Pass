import { NextResponse, type NextRequest } from 'next/server'
import type { PublicationStatus } from '@/lib/command-types'
import { getSessionFromCookies } from '@/lib/server/auth'
import { sendPassEmail } from '@/lib/server/email'
import {
  getPublicEventUrl,
  slugifyEventName,
  transitionEventPublicationInDb,
} from '@/lib/server/publishing'
import { readDb, withDbTransaction } from '@/lib/server/store'

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ orgId: string; eventId: string }> },
) {
  const { orgId, eventId } = await context.params
  const active = await getSessionFromCookies()
  if (!active) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }
  if (
    active.principalType !== 'SUPER_ADMIN' &&
    !(active.principalType === 'ORGANISATION_ACCOUNT' && active.organisationAccount?.organisationId === orgId)
  ) {
    return NextResponse.json({ error: 'Forbidden. Cross-organisation access denied.' }, { status: 403 })
  }

  const body = await req.json()
  const action = String(body?.action ?? '')
  const performedByStaff = String(body?.performedByStaff ?? '').trim() || undefined

  if (action === 'update_slug') {
    const requestedSlug = slugifyEventName(String(body?.slug ?? ''))
    const res = await withDbTransaction((db) => {
      const ev = db.events.find((e) => e.id === eventId && e.organisationId === orgId)
      if (!ev) return { ok: false as const, status: 404, error: 'Event not found.' }
      const conflict = db.events.find(
        (e) => e.id !== eventId && e.slug?.toLowerCase() === requestedSlug.toLowerCase(),
      )
      if (conflict) {
        return {
          ok: false as const,
          status: 409,
          error: `The slug "${requestedSlug}" is already in use by another event.`,
        }
      }
      ev.slug = requestedSlug
      ev.updatedAt = new Date().toISOString()
      return {
        ok: true as const,
        slug: ev.slug,
        publicUrl: getPublicEventUrl(ev.slug, req.nextUrl.origin),
      }
    })
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status })
    return NextResponse.json(res)
  }

  if (action === 'transition') {
    const targetStatus = String(body?.targetStatus ?? '') as PublicationStatus
    const actor =
      active.superAdmin?.fullName ??
      active.organisationAccount?.username ??
      'Operations'

    const res = await withDbTransaction((db) => {
      const ev = db.events.find((e) => e.id === eventId && e.organisationId === orgId)
      if (!ev) return { ok: false as const, status: 404, error: 'Event not found.' }
      return transitionEventPublicationInDb(db, {
        eventId,
        targetStatus,
        actor,
        actorType: active.principalType,
        performedByStaff,
      })
    })
    if (!res.ok) {
      return NextResponse.json(
        { error: res.error, missing: res.missing },
        { status: res.status },
      )
    }
    return NextResponse.json({
      ok: true,
      event: res.event,
      publicUrl: res.event.slug ? getPublicEventUrl(res.event.slug, req.nextUrl.origin) : null,
    })
  }

  if (action === 'resend_tickets') {
    const orderRef = String(body?.orderRef ?? '').trim()
    const db = readDb()
    const order = db.orders.find((o) => o.reference === orderRef && o.eventId === eventId)
    if (!order) return NextResponse.json({ error: 'Order not found.' }, { status: 404 })
    if (order.status !== 'Successful') {
      return NextResponse.json({ error: 'Tickets can only be resent for paid/confirmed orders.' }, { status: 400 })
    }
    const event = db.events.find((e) => e.id === eventId)
    const orderUrl = `${req.nextUrl.origin}/orders/${encodeURIComponent(order.reference)}`
    const emailRes = await sendPassEmail({
      to: order.customerEmail,
      subject: `Your PASS Tickets — ${event?.name ?? 'Event'} (${order.reference})`,
      text: `Your order ${order.reference} is confirmed. View and download your tickets here: ${orderUrl}`,
      html: `<p>Hi ${order.customerName},</p><p>Your PASS order <strong>${order.reference}</strong> for <strong>${event?.name ?? 'Event'}</strong> is confirmed.</p><p><a href="${orderUrl}">View &amp; download your tickets</a></p>`,
    })
    await withDbTransaction((wdb) => {
      const target = wdb.orders.find((o) => o.reference === orderRef)
      if (target) {
        target.emailDeliveryStatus = emailRes.sent
          ? 'Sent'
          : emailRes.provider === 'unconfigured'
            ? 'Unconfigured'
            : 'Failed'
        target.emailDeliveryReason = emailRes.reason
      }
    })
    return NextResponse.json({ ok: true, emailResult: emailRes })
  }

  return NextResponse.json({ error: 'Unknown publishing action.' }, { status: 400 })
}
