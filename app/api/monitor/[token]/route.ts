import { NextResponse, type NextRequest } from 'next/server'
import { hashToken, verifyPassword } from '@/lib/server/crypto'
import { readDb, writeDb } from '@/lib/server/store'

export async function POST(req: NextRequest, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params
  const body = await req.json().catch(() => ({}))
  const suppliedPassword = String(body?.password ?? '')

  const db = readDb()
  const rec = db.eventMonitoringTokens.find((t) => t.tokenHash === hashToken(token))
  if (!rec || rec.revokedAt || new Date(rec.expiresAt).getTime() <= Date.now()) {
    return NextResponse.json({ error: 'This monitoring link is invalid, expired, or revoked.' }, { status: 404 })
  }

  if (rec.passwordHash) {
    if (!suppliedPassword) {
      return NextResponse.json({ passwordRequired: true, title: rec.title }, { status: 401 })
    }
    if (!verifyPassword(suppliedPassword, rec.passwordHash)) {
      return NextResponse.json({ passwordRequired: true, error: 'Incorrect monitoring link password.' }, { status: 401 })
    }
  }

  const event = db.events.find((e) => e.id === rec.eventId)
  if (!event) return NextResponse.json({ error: 'Event not found.' }, { status: 404 })

  rec.viewCount += 1
  writeDb(db)

  const tiers = db.ticketTypes.filter((t) => t.eventId === event.id)
  const sold = tiers.reduce((s, t) => s + t.sold, 0)
  const capacity = tiers.reduce((s, t) => s + t.capacity, 0) || event.capacity
  const revenueNgn = tiers.reduce((s, t) => s + t.sold * t.priceNgn, 0)
  const attendees = db.attendees.filter((a) => a.eventId === event.id)
  const checkedIn = attendees.filter((a) => a.checkedIn).length

  // STRICT read-only projection — zero attendee PII, zero exports, zero credentials, zero ops notes.
  return NextResponse.json({
    title: rec.title,
    expiresAt: rec.expiresAt,
    visibility: rec.visibility,
    event: {
      eventCode: event.eventCode,
      name: rec.visibility.eventDetails ? event.name : 'PASS Monitored Event',
      venue: rec.visibility.eventDetails ? `${event.venue}, ${event.city}` : undefined,
      startAt: rec.visibility.eventDetails ? event.startAt : undefined,
      status: rec.visibility.eventStatus ? event.status : undefined,
    },
    metrics: {
      ticketsSold: rec.visibility.ticketSales ? sold : undefined,
      ticketsAvailable: rec.visibility.ticketAvailability ? Math.max(0, capacity - sold) : undefined,
      capacity: rec.visibility.ticketAvailability ? capacity : undefined,
      attendeeCount: rec.visibility.attendeeStats ? attendees.length : undefined,
      checkedInCount: rec.visibility.checkInStats ? checkedIn : undefined,
      grossRevenueNgn: rec.visibility.revenue ? revenueNgn : undefined,
    },
  })
}
