import { createHash, randomUUID } from 'node:crypto'
import { Router } from 'express'
import multer from 'multer'
import { generateEventCode } from '../lib/crypto'
import { env } from '../lib/env'
import { prisma } from '../lib/prisma'
import { requireAuth, requireOrgAccess } from '../middleware/auth'
import { writeAuditLog } from '../services/audit'

export const orgRouter = Router()
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } })

orgRouter.get('/:orgId', requireAuth, requireOrgAccess, async (req, res, next) => {
  try {
    const orgId = String(req.params.orgId)
    const organisation = await prisma.organisation.findUnique({
      where: { id: orgId },
      include: {
        account: {
          select: { id: true, accountCode: true, username: true, status: true, lastLoginAt: true },
        },
      },
    })
    if (!organisation) {
      res.status(404).json({ error: 'Organisation not found.' })
      return
    }

    const events = await prisma.event.findMany({ where: { organisationId: orgId }, orderBy: { createdAt: 'desc' } })
    const eventIds = events.map((e) => e.id)

    const [ticketTypes, tickets, orders, payments, refunds, attendees, gates, checkIns, disputes, settlements, activityLogs] =
      await Promise.all([
        prisma.ticketType.findMany({ where: { eventId: { in: eventIds } }, orderBy: { sortOrder: 'asc' } }),
        prisma.ticket.findMany({ where: { eventId: { in: eventIds } } }),
        prisma.order.findMany({ where: { eventId: { in: eventIds } }, orderBy: { createdAt: 'desc' } }),
        prisma.payment.findMany({ where: { eventId: { in: eventIds } }, orderBy: { createdAt: 'desc' } }),
        prisma.refund.findMany({ where: { eventId: { in: eventIds } }, orderBy: { createdAt: 'desc' } }),
        prisma.attendee.findMany({ where: { eventId: { in: eventIds } } }),
        prisma.gate.findMany({ where: { eventId: { in: eventIds } } }),
        prisma.checkIn.findMany({ where: { eventId: { in: eventIds } } }),
        prisma.dispute.findMany({ where: { eventId: { in: eventIds } }, orderBy: { createdAt: 'desc' } }),
        prisma.settlement.findMany({ where: { eventId: { in: eventIds } } }),
        prisma.auditLog.findMany({
          where: { OR: [{ eventId: { in: eventIds } }, { resource: { contains: organisation.orgCode } }] },
          orderBy: { timestamp: 'desc' },
          take: 100,
        }),
      ])

    const grossRevenueNgn = ticketTypes.reduce((sum, t) => sum + t.sold * t.priceNgn, 0)
    const totalRefundsNgn = refunds.reduce((sum, r) => sum + r.amountNgn, 0)

    res.json({
      organisation,
      account: organisation.account,
      isSuperAdminOverride: req.auth?.principalType === 'SUPER_ADMIN',
      totals: {
        totalEvents: events.length,
        liveEvents: events.filter((e) => e.status === 'Live').length,
        ticketsSold: ticketTypes.reduce((s, t) => s + t.sold, 0),
        ticketsCapacity: ticketTypes.reduce((s, t) => s + t.capacity, 0),
        grossRevenueNgn,
        netRevenueNgn: Math.max(0, grossRevenueNgn - Math.round(grossRevenueNgn * 0.065) - totalRefundsNgn),
        totalOrders: orders.length,
        totalAttendees: attendees.length,
        totalCheckIns: checkIns.length,
        openDisputes: disputes.filter((d) => d.status === 'Open' || d.status === 'Investigating').length,
        totalRefundsNgn,
      },
      events,
      ticketTypes,
      tickets,
      orders,
      payments,
      refunds,
      attendees,
      gates,
      checkIns,
      disputes,
      settlements,
      notifications: [],
      activityLogs,
    })
  } catch (err) {
    next(err)
  }
})

orgRouter.post('/:orgId/events', requireAuth, requireOrgAccess, async (req, res, next) => {
  try {
    const orgId = String(req.params.orgId)
    const org = await prisma.organisation.findUnique({ where: { id: orgId } })
    if (!org) {
      res.status(404).json({ error: 'Organisation not found.' })
      return
    }

    const name = String(req.body?.name ?? '').trim()
    const venue = String(req.body?.venue ?? '').trim()
    const startDate = String(req.body?.eventStartDate ?? req.body?.startDate ?? '').trim()
    const startTime = String(req.body?.eventStartTime ?? req.body?.startTime ?? '09:00').trim()
    const endDate = String(req.body?.eventEndDate ?? req.body?.endDate ?? startDate).trim()
    const endTime = String(req.body?.eventEndTime ?? req.body?.endTime ?? '17:00').trim()
    const salesOpenDate = String(req.body?.salesOpenDate ?? new Date().toISOString().slice(0, 10)).trim()
    const salesOpenTime = String(req.body?.salesOpenTime ?? '00:00').trim()
    const salesCloseDate = String(req.body?.salesCloseDate ?? endDate).trim()
    const salesCloseTime = String(req.body?.salesCloseTime ?? '23:59').trim()

    if (!name || !venue || !startDate) {
      res.status(400).json({ error: 'Event name, venue, and start date are required.' })
      return
    }

    const startAt = new Date(`${startDate}T${startTime}:00`)
    const endAt = new Date(`${endDate}T${endTime}:00`)
    const salesOpenAt = new Date(`${salesOpenDate}T${salesOpenTime}:00`)
    const salesCloseAt = new Date(`${salesCloseDate}T${salesCloseTime}:00`)
    if (endAt <= startAt) {
      res.status(400).json({ error: 'Event End date & time must be after Event Start.' })
      return
    }
    if (salesCloseAt <= salesOpenAt) {
      res.status(400).json({ error: 'Ticket Sales Closing must be after Ticket Sales Opening.' })
      return
    }

    const slugBase = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 72) || 'pass-event'
    const slugExists = await prisma.event.findUnique({ where: { slug: slugBase } })
    const slug = slugExists ? `${slugBase}-${randomUUID().slice(0, 4)}` : slugBase
    const count = await prisma.event.count()
    const eventCode = generateEventCode(count + 1)

    const clientRecord = await prisma.clientRecord.upsert({
      where: { email: org.email },
      update: {},
      create: { name: org.name, contactName: org.contactName, email: org.email, phone: org.phone },
    })

    const tiers = Array.isArray(req.body?.ticketTiers) ? req.body.ticketTiers : []

    const event = await prisma.$transaction(async (tx) => {
      const created = await tx.event.create({
        data: {
          eventCode,
          slug,
          publicationStatus: 'DRAFT',
          organisationId: org.id,
          clientId: clientRecord.id,
          name,
          description: String(req.body?.description ?? '').trim(),
          category: String(req.body?.category ?? 'Business').trim(),
          poster: String(req.body?.poster || '/events/business-summit.png'),
          websiteUrl: String(req.body?.websiteUrl ?? '').trim() || null,
          eventType: String(req.body?.eventType ?? 'Physical'),
          venue,
          address: String(req.body?.address ?? '').trim(),
          city: String(req.body?.city ?? 'Port Harcourt').trim(),
          state: String(req.body?.state ?? 'Rivers State').trim(),
          country: String(req.body?.country ?? 'Nigeria').trim(),
          googleMapsUrl: String(req.body?.googleMapsUrl ?? '').trim() || null,
          latitude: req.body?.latitude !== null && req.body?.latitude !== undefined ? Number(req.body.latitude) : null,
          longitude: req.body?.longitude !== null && req.body?.longitude !== undefined ? Number(req.body.longitude) : null,
          capacity: Math.max(1, Number(req.body?.capacity ?? 500)),
          expectedAttendance: Math.max(0, Number(req.body?.expectedAttendance ?? 0)),
          startAt,
          endAt,
          salesOpenAt,
          salesCloseAt,
          timezone: 'Africa/Lagos',
          status: 'Setup',
          operationsContactName: String(req.body?.contactName || org.contactName),
          operationsContactEmail: String(req.body?.contactEmail || org.email),
          operationsContactPhone: String(req.body?.contactPhone || org.phone),
        },
      })

      for (let i = 0; i < tiers.length; i++) {
        const t = tiers[i]
        const tName = String(t?.name ?? '').trim()
        const tCap = Math.floor(Number(t?.capacity ?? 0))
        if (!tName || tCap < 1) continue
        await tx.ticketType.create({
          data: {
            eventId: created.id,
            name: tName,
            description: String(t?.description ?? '').trim() || null,
            priceNgn: Math.max(0, Math.floor(Number(t?.priceNgn ?? 0))),
            capacity: tCap,
            minPerOrder: Math.max(1, Math.floor(Number(t?.minPerOrder ?? 1))),
            perOrderLimit: Math.max(1, Math.floor(Number(t?.perOrderLimit ?? 6))),
            sortOrder: i,
            salesOpenAt: t?.salesOpenAt ? new Date(t.salesOpenAt) : salesOpenAt,
            salesCloseAt: t?.salesCloseAt ? new Date(t.salesCloseAt) : salesCloseAt,
          },
        })
      }

      await tx.gate.create({ data: { eventId: created.id, name: 'Main Gate', location: venue } })
      return created
    })

    await writeAuditLog({
      actor: req.auth!.actorLabel,
      actorType: req.auth!.principalType,
      performedByStaff: String(req.body?.performedByStaff ?? '').trim() || undefined,
      action: `Created event "${event.name}" (${event.eventCode})`,
      resource: `${org.orgCode} / ${event.eventCode}`,
      eventId: event.id,
      outcome: 'Success',
    })

    res.status(201).json({ ok: true, event })
  } catch (err) {
    next(err)
  }
})

orgRouter.post('/:orgId/events/upload-banner', requireAuth, requireOrgAccess, upload.single('file'), async (req, res) => {
  if (!env.cloudinaryCloudName || !env.cloudinaryApiKey || !env.cloudinaryApiSecret) {
    res.status(503).json({
      error: 'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in Render.',
      configured: false,
    })
    return
  }
  const file = req.file
  if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
    res.status(400).json({ error: 'Please upload a valid JPG, PNG, or WebP image (max 5 MB).' })
    return
  }

  const orgId = String(req.params.orgId).replace(/[^a-zA-Z0-9_-]/g, '')
  const folder = `pass/events/${orgId}`
  const publicId = `banner-${randomUUID().slice(0, 12)}`
  const timestamp = String(Math.floor(Date.now() / 1000))
  const sig = createHash('sha1')
    .update(`folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${env.cloudinaryApiSecret}`)
    .digest('hex')

  const form = new FormData()
  form.append('file', `data:${file.mimetype};base64,${file.buffer.toString('base64')}`)
  form.append('api_key', env.cloudinaryApiKey)
  form.append('timestamp', timestamp)
  form.append('folder', folder)
  form.append('public_id', publicId)
  form.append('signature', sig)

  const upstream = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(env.cloudinaryCloudName)}/image/upload`, {
    method: 'POST',
    body: form,
  })
  const json = (await upstream.json().catch(() => ({}))) as { secure_url?: string; public_id?: string; error?: { message?: string } }
  if (!upstream.ok || !json.secure_url) {
    res.status(502).json({ error: json?.error?.message || 'Cloudinary upload failed.' })
    return
  }
  res.json({ ok: true, url: json.secure_url, publicId: json.public_id })
})
