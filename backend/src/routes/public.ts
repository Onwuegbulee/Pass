import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { signTicketQrPayload, verifyPaystackSignature } from '../lib/crypto'
import { env } from '../lib/env'
import { prisma } from '../lib/prisma'
import { writeAuditLog } from '../services/audit'

export const publicRouter = Router()
export const paymentsRouter = Router()

const VISIBLE_STATUSES = new Set(['PUBLISHED', 'SALES_OPEN', 'SALES_CLOSED', 'SOLD_OUT'])

publicRouter.get('/events/:slug', async (req, res, next) => {
  try {
    const allowPreview = req.query.preview === '1'
    const event = await prisma.event.findUnique({
      where: { slug: req.params.slug },
      include: { ticketTypes: { where: { published: true }, orderBy: { sortOrder: 'asc' } } },
    })
    if (!event || (!allowPreview && (event.hiddenFromPublic || !VISIBLE_STATUSES.has(event.publicationStatus)))) {
      res.status(404).json({ error: 'Public event not found or not currently published.' })
      return
    }

    res.json({
      slug: event.slug,
      publicUrl: `${env.publicAppUrl}/events/${event.slug}`,
      name: event.name,
      description: event.description,
      category: event.category,
      poster: event.poster,
      eventType: event.eventType,
      websiteUrl: event.websiteUrl,
      venue: event.venue,
      address: event.address,
      city: event.city,
      state: event.state,
      country: event.country,
      latitude: event.latitude,
      longitude: event.longitude,
      mapsUrl: event.googleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${event.venue}, ${event.city}`)}`,
      startAt: event.startAt,
      endAt: event.endAt,
      salesOpenAt: event.salesOpenAt,
      salesCloseAt: event.salesCloseAt,
      timezone: event.timezone,
      publicationStatus: event.publicationStatus,
      serviceFeePct: 5,
      ticketCategories: event.ticketTypes.map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        priceNgn: t.priceNgn,
        capacity: t.capacity,
        available: Math.max(0, t.capacity - t.sold - t.reserved),
        minPerOrder: t.minPerOrder,
        perOrderLimit: t.perOrderLimit,
        salesOpenAt: t.salesOpenAt,
        salesCloseAt: t.salesCloseAt,
        soldOut: t.capacity - t.sold - t.reserved <= 0,
      })),
    })
  } catch (err) {
    next(err)
  }
})

publicRouter.get('/orders/:orderRef', async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({
      where: { reference: req.params.orderRef },
      include: { event: true, tickets: true },
    })
    if (!order) {
      res.status(404).json({ error: 'Order not found.' })
      return
    }
    res.json({ order, event: order.event, tickets: order.tickets })
  } catch (err) {
    next(err)
  }
})

paymentsRouter.post('/paystack/webhook', async (req, res, next) => {
  try {
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body)
    const signature = req.headers['x-paystack-signature'] as string | undefined
    if (!verifyPaystackSignature(rawBody, signature)) {
      res.status(401).json({ error: 'Invalid Paystack webhook signature.' })
      return
    }

    const payload = JSON.parse(rawBody)
    if (payload?.event !== 'charge.success') {
      res.json({ ok: true, ignored: true })
      return
    }

    const orderRef = String(payload?.data?.reference ?? '')
    const providerRef = String(payload?.data?.id ?? orderRef)
    const eventKey = `paystack:charge.success:${providerRef}`

    const existingHook = await prisma.webhookEvent.findUnique({ where: { eventKey } })
    if (existingHook) {
      res.json({ ok: true, idempotent: true })
      return
    }

    await prisma.$transaction(async (tx) => {
      await tx.webhookEvent.create({ data: { provider: 'Paystack', eventKey, payload } })
      const order = await tx.order.findUnique({ where: { reference: orderRef } })
      if (!order || order.status === 'Successful') return
      const tier = await tx.ticketType.findFirst({ where: { eventId: order.eventId, name: order.ticketTypeName } })
      if (!tier) return

      await tx.ticketType.update({
        where: { id: tier.id },
        data: { reserved: { decrement: Math.min(tier.reserved, order.quantity) }, sold: { increment: order.quantity } },
      })
      await tx.order.update({ where: { id: order.id }, data: { status: 'Successful' } })

      for (let i = 0; i < order.quantity; i++) {
        const ticketCode = `TKT-${randomUUID().slice(0, 8).toUpperCase()}`
        await tx.ticket.create({
          data: {
            ticketCode,
            qrPayload: signTicketQrPayload(order.eventId, ticketCode),
            eventId: order.eventId,
            ticketTypeId: tier.id,
            orderRef: order.reference,
            holderName: order.customerName,
            holderEmail: order.customerEmail,
            status: 'Issued',
          },
        })
      }
    })

    await writeAuditLog({
      actor: 'Paystack Webhook',
      actorType: 'SYSTEM',
      action: `Verified charge.success for ${orderRef}`,
      resource: orderRef,
      outcome: 'Success',
    })
    res.json({ ok: true, idempotent: false })
  } catch (err) {
    next(err)
  }
})
