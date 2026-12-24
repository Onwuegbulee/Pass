import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { hashPassword, hashToken, verifyPassword } from '../lib/crypto'
import { prisma } from '../lib/prisma'
import {
  SESSION_COOKIE_NAME,
  getCookieOptions,
  issuePersistentSession,
  requireAuth,
} from '../middleware/auth'
import { writeAuditLog } from '../services/audit'
import { ensureSuperAdminProvisioned } from '../services/provisioning'

export const authRouter = Router()

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please wait and try again.' },
})

authRouter.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const identifier = String(req.body?.identifier ?? '').trim().toLowerCase()
    const password = String(req.body?.password ?? '')
    const rememberMe = Boolean(req.body?.rememberMe)
    const portal = req.body?.portal === 'operations' ? 'operations' : 'command'
    const ip = req.ip || 'unknown'
    const userAgent = String(req.headers['user-agent'] || 'browser').slice(0, 120)

    if (!identifier || !password) {
      res.status(400).json({ error: 'Please enter both your email/username and password.' })
      return
    }

    if (portal === 'command') {
      await ensureSuperAdminProvisioned()
      const totalAdmins = await prisma.superAdminUser.count()
      if (totalAdmins === 0) {
        res.status(503).json({
          error:
            'Super Admin account is not provisioned. Set PASS_SUPER_ADMIN_EMAIL and PASS_SUPER_ADMIN_PASSWORD in Render.',
        })
        return
      }

      const admin = await prisma.superAdminUser.findFirst({
        where: {
          OR: [{ email: identifier }, { username: identifier }],
        },
      })

      if (!admin || !verifyPassword(password, admin.passwordHash)) {
        await writeAuditLog({
          actor: identifier,
          actorType: 'SUPER_ADMIN',
          action: 'Failed Super Admin sign-in attempt',
          resource: 'PASS Command Auth',
          ip,
          userAgent,
          outcome: 'Failed',
        })
        res.status(401).json({ error: 'Invalid credentials. Please check and try again.' })
        return
      }

      if (!admin.active) {
        res.status(403).json({ error: 'This Super Admin account is deactivated.' })
        return
      }

      await prisma.superAdminUser.update({
        where: { id: admin.id },
        data: { lastLoginAt: new Date() },
      })

      const { token, maxAgeMs } = await issuePersistentSession({
        principalType: 'SUPER_ADMIN',
        principalId: admin.id,
        sessionVersion: admin.sessionVersion,
        rememberMe,
        ip,
        userAgent,
      })

      await writeAuditLog({
        actor: admin.fullName,
        actorType: 'SUPER_ADMIN',
        action: 'Signed in to PASS Command',
        resource: admin.email,
        ip,
        userAgent,
        outcome: 'Success',
      })

      res.cookie(SESSION_COOKIE_NAME, token, getCookieOptions(maxAgeMs))
      res.json({
        ok: true,
        principalType: 'SUPER_ADMIN',
        mustChangePassword: admin.mustChangePassword,
        redirectTo: admin.mustChangePassword ? '/superadmin/change-password' : '/superadmin/dashboard',
        user: {
          id: admin.id,
          username: admin.username,
          email: admin.email,
          fullName: admin.fullName,
          role: admin.role,
          permissions: admin.permissions,
          mustChangePassword: admin.mustChangePassword,
        },
      })
      return
    }

    // Organisation Account login (primary PASS Operations model)
    const orgAccount = await prisma.organisationAccount.findFirst({
      where: {
        OR: [
          { username: { equals: identifier, mode: 'insensitive' } },
          { accountCode: { equals: identifier, mode: 'insensitive' } },
        ],
      },
    })

    if (!orgAccount) {
      await writeAuditLog({
        actor: identifier,
        actorType: 'ORGANISATION_ACCOUNT',
        action: 'Failed Organisation sign-in (unknown username)',
        resource: 'PASS Operations Auth',
        ip,
        userAgent,
        outcome: 'Failed',
      })
      res.status(401).json({ error: 'Invalid organisation username or password.' })
      return
    }

    if (orgAccount.status !== 'Active') {
      await writeAuditLog({
        actor: orgAccount.username,
        actorType: 'ORGANISATION_ACCOUNT',
        action: `Blocked sign-in to ${orgAccount.status} organisation account`,
        resource: orgAccount.accountCode,
        ip,
        userAgent,
        outcome: 'Blocked',
      })
      res.status(403).json({
        error: `This organisation account is currently ${orgAccount.status}. Contact PASS Command.`,
      })
      return
    }

    if (!verifyPassword(password, orgAccount.passwordHash)) {
      await prisma.organisationAccount.update({
        where: { id: orgAccount.id },
        data: { failedLoginAttempts: { increment: 1 } },
      })
      await writeAuditLog({
        actor: orgAccount.username,
        actorType: 'ORGANISATION_ACCOUNT',
        action: 'Failed Organisation sign-in (invalid password)',
        resource: orgAccount.accountCode,
        ip,
        userAgent,
        outcome: 'Failed',
      })
      res.status(401).json({ error: 'Invalid organisation username or password.' })
      return
    }

    await prisma.organisationAccount.update({
      where: { id: orgAccount.id },
      data: { failedLoginAttempts: 0, lastLoginAt: new Date() },
    })

    const { token, maxAgeMs } = await issuePersistentSession({
      principalType: 'ORGANISATION_ACCOUNT',
      principalId: orgAccount.id,
      organisationId: orgAccount.organisationId,
      sessionVersion: orgAccount.sessionVersion,
      rememberMe,
      ip,
      userAgent,
    })

    await writeAuditLog({
      actor: orgAccount.username,
      actorType: 'ORGANISATION_ACCOUNT',
      action: 'Signed in to PASS Organisation dashboard',
      resource: orgAccount.accountCode,
      ip,
      userAgent,
      outcome: 'Success',
    })

    res.cookie(SESSION_COOKIE_NAME, token, getCookieOptions(maxAgeMs))
    res.json({
      ok: true,
      principalType: 'ORGANISATION_ACCOUNT',
      redirectTo: `/org/${orgAccount.organisationId}`,
      organisationAccount: {
        id: orgAccount.id,
        accountCode: orgAccount.accountCode,
        organisationId: orgAccount.organisationId,
        username: orgAccount.username,
        status: orgAccount.status,
      },
    })
  } catch (err) {
    next(err)
  }
})

authRouter.post('/logout', async (req, res, next) => {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME]
    if (rawToken && typeof rawToken === 'string') {
      await prisma.session.updateMany({
        where: { tokenHash: hashToken(rawToken), revokedAt: null },
        data: { revokedAt: new Date() },
      })
    }
    res.clearCookie(SESSION_COOKIE_NAME, getCookieOptions(0))
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

authRouter.get('/me', requireAuth, async (req, res) => {
  res.json({ authenticated: true, auth: req.auth })
})

authRouter.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    if (req.auth?.principalType !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Only Super Admin accounts can change password here.' })
      return
    }
    const newPassword = String(req.body?.newPassword ?? '')
    if (newPassword.length < 10) {
      res.status(400).json({ error: 'Password must be at least 10 characters.' })
      return
    }

    const updated = await prisma.superAdminUser.update({
      where: { id: req.auth.principalId },
      data: {
        passwordHash: hashPassword(newPassword),
        mustChangePassword: false,
        sessionVersion: { increment: 1 },
      },
    })

    const { token, maxAgeMs } = await issuePersistentSession({
      principalType: 'SUPER_ADMIN',
      principalId: updated.id,
      sessionVersion: updated.sessionVersion,
      rememberMe: false,
      ip: req.ip || 'unknown',
      userAgent: String(req.headers['user-agent'] || 'browser').slice(0, 120),
    })

    await writeAuditLog({
      actor: updated.fullName,
      actorType: 'SUPER_ADMIN',
      action: 'Changed Super Admin password',
      resource: updated.email,
      outcome: 'Success',
    })

    res.cookie(SESSION_COOKIE_NAME, token, getCookieOptions(maxAgeMs))
    res.json({ ok: true, redirectTo: '/superadmin/dashboard' })
  } catch (err) {
    next(err)
  }
})
