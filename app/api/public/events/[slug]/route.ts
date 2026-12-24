import { NextResponse, type NextRequest } from 'next/server'
import { getPublicEventUrl, releaseExpiredReservationsInDb } from '@/lib/server/publishing'
import { withDbTransaction } from '@/lib/server/store'

const PUBLIC_VISIBLE_STATUSES = new Set(['PUBLISHED', 'SALES_OPEN', 'SALES_CLOSED', 'SOLD_OUT'])

/**
 * Unauthenticated public endpoint returning ONLY safe public event information.
 * Never exposes organisation credentials, internal IDs, financial data, or staff details.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params
  const allowPreview = req.nextUrl.searchParams.get('preview') === '1'

  const payload = await withDbTransaction((db) => {
    releaseExpiredReservationsInDb(db)
    const event = db.events.find((e) => e.slug?.toLowerCase() === slug.toLowerCase())
    if (!event) return null

    const pubStatus = event.publicationStatus ?? 'DRAFT'
    if (!allowPreview && (event.hiddenFromPublic || !PUBLIC_VISIBLE_STATUSES.has(pubStatus))) {
      return null
    }

    const tiers = db.ticketTypes
      .filter((t) => t.eventId === event.id && t.published !== false)
      .map((t) => {
        const reserved = t.reserved ?? 0
        const available = Math.max(0, t.capacity - t.sold - reserved)
        return {
          id: t.id,
          name: t.name,
          priceNgn: t.priceNgn,
          capacity: t.capacity,
          available,
          perOrderLimit: t.perOrderLimit ?? 6,
          salesOpenAt: t.salesOpenAt,
          salesCloseAt: t.salesCloseAt,
          soldOut: available <= 0,
        }
      })

    const mapsQuery =
      typeof event.latitude === 'number' && typeof event.longitude === 'number'
        ? `${event.latitude},${event.longitude}`
        : encodeURIComponent(
            [event.venue, event.address, event.city, event.state, event.country].filter(Boolean).join(', '),
          )

    return {
      slug: event.slug!,
      publicUrl: getPublicEventUrl(event.slug!, req.nextUrl.origin),
      name: event.name,
      description: event.description,
      category: event.category,
      poster: event.poster,
      eventType: event.eventType,
      websiteUrl: event.websiteUrl ?? null,
      venue: event.venue,
      address: event.address,
      city: event.city,
      state: event.state,
      country: event.country,
      latitude: event.latitude ?? null,
      longitude: event.longitude ?? null,
      mapsUrl: event.googleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`,
      startAt: event.startAt,
      endAt: event.endAt,
      salesOpenAt: event.salesOpenAt,
      salesCloseAt: event.salesCloseAt,
      timezone: event.timezone,
      publicationStatus: pubStatus,
      serviceFeePct: db.platformSettings.businessRules.serviceFeePct ?? 5,
      ticketCategories: tiers,
    }
  })

  if (!payload) {
    return NextResponse.json({ error: 'Public event not found or not currently published.' }, { status: 404 })
  }

  return NextResponse.json(payload)
}
