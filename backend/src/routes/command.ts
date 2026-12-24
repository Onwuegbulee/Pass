import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import {
  generateOrganisationCode,
  generateOrganisationUsername,
  generateTemporaryPassword,
  hashPassword,
} from '../lib/crypto'
import { prisma } from '../lib/prisma'
import { requireAuth, requireSuperAdmin } from '../middleware/auth'
import { writeAuditLog } from '../services/audit'

export const commandRouter = Router()
commandRouter.use(requireAuth, requireSuperAdmin)

commandRouter.get('/overview', async (_req, res, next) => {
  try {
    const [organisations, organisationAccounts, events, ticketTypes, orders, payments, refunds, auditLogs] =
      await Promise.all([
        prisma.organisation.findMany({ orderBy: { createdAt: 'desc' } }),
        prisma.organisationAccount.findMany({
          select: {
            id: true,
            accountCode: true,
            organisationId: true,
            username: true,
            status: true,
            failedLoginAttempts: true,
            lastLoginAt: true,
            createdAt: true,
          },
        }),
        prisma.event.findMany({ orderBy: { createdAt: 'desc' } }),
        prisma.ticketType.findMany(),
        prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
        prisma.payment.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
        prisma.refund.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
        prisma.auditLog.findMany({ orderBy: { timestamp: 'desc' }, take: 100 }),
      ])

    res.json({
      kpis: {
        totalEvents: events.length,
        totalOrganisations: organisations.length,
        activeOrganisationAccounts: organisationAccounts.filter((a) => a.status === 'Active').length,
        totalTicketsSold: ticketTypes.reduce((sum, t) => sum + t.sold, 0),
        grossTicketRevenue: ticketTypes.reduce((sum, t) => sum + t.sold * t.priceNgn, 0),
        totalTransactions: payments.length,
      },
      organisations,
      organisationAccounts,
      events,
      ticketTypes,
      orders,
      payments,
      refunds,
      auditLogs,
    })
  } catch (err) {
    next(err)
  }
})

commandRouter.get('/organisations', async (_req, res, next) => {
  try {
    const organisations = await prisma.organisation.findMany({
      include: {
        account: {
          select: {
            id: true,
            accountCode: true,
            username: true,
            status: true,
            failedLoginAttempts: true,
            lastLoginAt: true,
            createdAt: true,
          },
        },
        _count: { select: { events: true } },
      },
      orderBy: { createdAt: 'desc' },
    })
    res.json({ organisations })
  } catch (err) {
    next(err)
  }
})

commandRouter.post('/organisations', async (req, res, next) => {
  try {
    const name = String(req.body?.name ?? '').trim()
    const contactName = String(req.body?.contactName ?? '').trim()
    const email = String(req.body?.email ?? '').trim().toLowerCase()
    const phone = String(req.body?.phone ?? '').trim()

    if (!name || !contactName || !email || !email.includes('@') || !phone) {
      res.status(400).json({
        error: 'All four fields are required: Organisation Name, Contact Person, Email, and Phone Number.',
      })
      return
    }

    const existing = await prisma.organisation.findFirst({
      where: { OR: [{ email }, { name: { equals: name, mode: 'insensitive' } }] },
    })
    if (existing) {
      res.status(409).json({ error: `Organisation already exists (${existing.orgCode}).` })
      return
    }

    const count = await prisma.organisation.count()
    const existingAccounts = await prisma.organisationAccount.findMany({ select: { username: true } })
    const orgCode = generateOrganisationCode(count + 1)
    const username = generateOrganisationUsername(name, existingAccounts.map((a) => a.username))
    const temporaryPassword = generateTemporaryPassword()

    const { organisation, account } = await prisma.$transaction(async (tx) => {
      const org = await tx.organisation.create({
        data: {
          orgCode,
          name,
          contactName,
          email,
          phone,
          settings: {
            timezone: 'Africa/Lagos',
            currency: 'NGN',
            defaultServiceFeePct: 5.0,
            notifyOnOrder: true,
            notifyOnDispute: true,
            notifyOnRefund: true,
            internalNotes: '',
          },
        },
      })
      const acc = await tx.organisationAccount.create({
        data: {
          accountCode: `ACC-${orgCode}`,
          organisationId: org.id,
          username,
          status: 'Active',
          passwordHash: hashPassword(temporaryPassword),
          sessionVersion: 1,
        },
      })
      return { organisation: org, account: acc }
    })

    await writeAuditLog({
      actor: req.auth!.actorLabel,
      actorType: 'SUPER_ADMIN',
      action: `Created organisation ${organisation.name} and auto-provisioned account ${account.username}`,
      resource: `${organisation.orgCode} / ${account.accountCode}`,
      outcome: 'Success',
    })

    res.status(201).json({
      ok: true,
      organisation,
      credentials: {
        organisationId: organisation.id,
        organisationName: organisation.name,
        orgCode: organisation.orgCode,
        contactName: organisation.contactName,
        email: organisation.email,
        phone: organisation.phone,
        accountId: account.id,
        accountCode: account.accountCode,
        username: account.username,
        temporaryPassword,
        status: account.status,
        loginUrl: '/login',
        dashboardUrl: `/org/${organisation.id}`,
      },
    })
  } catch (err) {
    next(err)
  }
})

commandRouter.patch('/organisations/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id)
    const action = String(req.body?.action ?? '')

    const account = await prisma.organisationAccount.findUnique({ where: { organisationId: id } })
    if (!account) {
      res.status(404).json({ error: 'Organisation account not found.' })
      return
    }

    if (action === 'suspend' || action === 'reactivate') {
      const targetStatus = action === 'suspend' ? 'Suspended' : 'Active'
      await prisma.$transaction(async (tx) => {
        await tx.organisationAccount.update({
          where: { id: account.id },
          data: {
            status: targetStatus,
            ...(targetStatus === 'Suspended' ? { sessionVersion: { increment: 1 } } : {}),
          },
        })
        if (targetStatus === 'Suspended') {
          await tx.session.updateMany({
            where: { principalType: 'ORGANISATION_ACCOUNT', organisationId: id, revokedAt: null },
            data: { revokedAt: new Date() },
          })
        }
      })

      await writeAuditLog({
        actor: req.auth!.actorLabel,
        actorType: 'SUPER_ADMIN',
        action: `${action === 'suspend' ? 'Suspended' : 'Reactivated'} organisation account ${account.username}`,
        resource: account.accountCode,
        beforeValue: account.status,
        afterValue: targetStatus,
        outcome: 'Success',
      })

      res.json({ ok: true, status: targetStatus })
      return
    }

    if (action === 'revoke_sessions') {
      const revoked = await prisma.$transaction(async (tx) => {
        await tx.organisationAccount.update({
          where: { id: account.id },
          data: { sessionVersion: { increment: 1 } },
        })
        return tx.session.updateMany({
          where: { principalType: 'ORGANISATION_ACCOUNT', organisationId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        })
      })

      await writeAuditLog({
        actor: req.auth!.actorLabel,
        actorType: 'SUPER_ADMIN',
        action: `Revoked ${revoked.count} active session(s) for organisation account ${account.username}`,
        resource: account.accountCode,
        outcome: 'Success',
      })

      res.json({ ok: true, revokedCount: revoked.count })
      return
    }

    if (action === 'regenerate_password') {
      const org = await prisma.organisation.findUnique({ where: { id } })
      const temporaryPassword = generateTemporaryPassword()
      await prisma.$transaction(async (tx) => {
        await tx.organisationAccount.update({
          where: { id: account.id },
          data: {
            passwordHash: hashPassword(temporaryPassword),
            failedLoginAttempts: 0,
            sessionVersion: { increment: 1 },
          },
        })
        await tx.session.updateMany({
          where: { principalType: 'ORGANISATION_ACCOUNT', organisationId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        })
      })

      await writeAuditLog({
        actor: req.auth!.actorLabel,
        actorType: 'SUPER_ADMIN',
        action: `Regenerated password for ${account.username} (previous password invalidated & sessions revoked)`,
        resource: account.accountCode,
        outcome: 'Success',
      })

      res.json({
        ok: true,
        credentials: {
          organisationId: id,
          organisationName: org?.name ?? '',
          orgCode: org?.orgCode ?? '',
          contactName: org?.contactName ?? '',
          email: org?.email ?? '',
          phone: org?.phone ?? '',
          accountId: account.id,
          accountCode: account.accountCode,
          username: account.username,
          temporaryPassword,
          status: account.status,
          loginUrl: '/login',
          dashboardUrl: `/org/${id}`,
        },
      })
      return
    }

    if (action === 'edit') {
      const org = await prisma.organisation.update({
        where: { id },
        data: {
          ...(req.body?.name ? { name: String(req.body.name).trim() } : {}),
          ...(req.body?.contactName ? { contactName: String(req.body.contactName).trim() } : {}),
          ...(req.body?.email ? { email: String(req.body.email).trim().toLowerCase() } : {}),
          ...(req.body?.phone ? { phone: String(req.body.phone).trim() } : {}),
        },
      })
      await writeAuditLog({
        actor: req.auth!.actorLabel,
        actorType: 'SUPER_ADMIN',
        action: `Updated organisation details for ${org.orgCode}`,
        resource: org.orgCode,
        outcome: 'Success',
      })
      res.json({ ok: true, organisation: org })
      return
    }

    res.status(400).json({ error: `Unknown organisation action: ${randomUUID().slice(0, 4)}` })
  } catch (err) {
    next(err)
  }
})
