import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import { env } from '../lib/env'
import { hashToken } from '../lib/crypto'
import { prisma } from '../lib/prisma'

export const SESSION_COOKIE_NAME = 'pass_session'
export type PrincipalType = 'SUPER_ADMIN' | 'ORGANISATION_ACCOUNT' | 'EVENT_ACCOUNT'

export interface SessionTokenPayload {
  sid: string
  pt: PrincipalType
  pid: string
  oid?: string
  eid?: string
  sv: number
  iat: number
  exp: number
  rm: boolean
}

export interface AuthContext {
  sessionId: string
  principalType: PrincipalType
  principalId: string
  organisationId?: string
  eventId?: string
  actorLabel: string
  permissions: string[]
  mustChangePassword?: boolean
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext
    }
  }
}

export function signSessionToken(payload: SessionTokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const sig = createHmac('sha256', env.sessionSecret).update(encoded).digest('base64url')
  return `PSS1.${encoded}.${sig}`
}

export function verifySessionToken(rawToken: string): SessionTokenPayload | null {
  const parts = rawToken.split('.')
  if (parts.length !== 3 || parts[0] !== 'PSS1') return null
  const [, encoded, providedSig] = parts
  const expectedSig = createHmac('sha256', env.sessionSecret).update(encoded).digest('base64url')
  const a = Buffer.from(providedSig, 'utf8')
  const b = Buffer.from(expectedSig, 'utf8')
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionTokenPayload
    if (!parsed?.sid || !parsed?.pt || !parsed?.pid || !parsed?.exp) return null
    if (parsed.exp <= Date.now()) return null
    return parsed
  } catch {
    return null
  }
}

export function getCookieOptions(maxAgeMs: number) {
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: (env.isProd ? (env.cookieDomain ? 'lax' : 'none') : 'lax') as 'lax' | 'none',
    ...(env.cookieDomain ? { domain: env.cookieDomain } : {}),
    path: '/',
    maxAge: maxAgeMs,
  }
}

export async function issuePersistentSession(params: {
  principalType: PrincipalType
  principalId: string
  organisationId?: string
  eventId?: string
  sessionVersion: number
  rememberMe: boolean
  ip: string
  userAgent: string
}) {
  const hours = params.rememberMe ? 14 * 24 : 12
  const maxAgeMs = hours * 60 * 60 * 1000
  const now = new Date()
  const expiresAt = new Date(now.getTime() + maxAgeMs)
  const sessionId = `ses-${randomUUID()}`

  const token = signSessionToken({
    sid: sessionId,
    pt: params.principalType,
    pid: params.principalId,
    oid: params.organisationId,
    eid: params.eventId,
    sv: params.sessionVersion,
    iat: now.getTime(),
    exp: expiresAt.getTime(),
    rm: params.rememberMe,
  })

  await prisma.session.create({
    data: {
      id: sessionId,
      tokenHash: hashToken(token),
      principalType: params.principalType,
      principalId: params.principalId,
      organisationId: params.organisationId,
      eventId: params.eventId,
      rememberMe: params.rememberMe,
      ip: params.ip,
      userAgent: params.userAgent,
      expiresAt,
    },
  })

  return { token, maxAgeMs, sessionId, expiresAt }
}

/**
 * Validates the signed session cookie against PostgreSQL:
 * - Confirms the session row is not revoked or expired.
 * - Confirms the account is still Active.
 * - Confirms the account's current sessionVersion matches the token.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME]
    if (!rawToken || typeof rawToken !== 'string') {
      res.status(401).json({ error: 'Authentication required.' })
      return
    }

    const payload = verifySessionToken(rawToken)
    if (!payload) {
      res.status(401).json({ error: 'Invalid or expired session.' })
      return
    }

    const session = await prisma.session.findUnique({ where: { id: payload.sid } })
    if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
      res.status(401).json({ error: 'Session has been revoked or expired. Please sign in again.' })
      return
    }

    if (payload.pt === 'SUPER_ADMIN') {
      const admin = await prisma.superAdminUser.findUnique({ where: { id: payload.pid } })
      if (!admin || !admin.active || admin.sessionVersion !== payload.sv) {
        res.status(401).json({ error: 'Super Admin session is no longer valid.' })
        return
      }
      req.auth = {
        sessionId: session.id,
        principalType: 'SUPER_ADMIN',
        principalId: admin.id,
        actorLabel: admin.fullName,
        permissions: admin.permissions,
        mustChangePassword: admin.mustChangePassword,
      }
      next()
      return
    }

    if (payload.pt === 'ORGANISATION_ACCOUNT') {
      const account = await prisma.organisationAccount.findUnique({ where: { id: payload.pid } })
      if (!account || account.status !== 'Active' || account.sessionVersion !== payload.sv) {
        res.status(401).json({ error: 'Organisation account session is revoked or suspended.' })
        return
      }
      req.auth = {
        sessionId: session.id,
        principalType: 'ORGANISATION_ACCOUNT',
        principalId: account.id,
        organisationId: account.organisationId,
        actorLabel: account.username,
        permissions: ['ORG_OPERATIONS'],
      }
      next()
      return
    }

    const eventAccount = await prisma.eventAccount.findUnique({ where: { id: payload.pid } })
    if (!eventAccount || eventAccount.status !== 'Active' || eventAccount.sessionVersion !== payload.sv) {
      res.status(401).json({ error: 'Event account session is revoked or suspended.' })
      return
    }
    req.auth = {
      sessionId: session.id,
      principalType: 'EVENT_ACCOUNT',
      principalId: eventAccount.id,
      eventId: eventAccount.eventId,
      actorLabel: eventAccount.loginIdentifier,
      permissions: ['EVENT_OPERATIONS'],
    }
    next()
  } catch (err) {
    next(err)
  }
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.auth || req.auth.principalType !== 'SUPER_ADMIN' || !req.auth.permissions.includes('SUPER_ADMIN')) {
    res.status(403).json({ error: 'Unauthorised. SUPER_ADMIN permission required.' })
    return
  }
  next()
}

export function requireOrgAccess(req: Request, res: Response, next: NextFunction) {
  const orgId = req.params.orgId
  if (!req.auth) {
    res.status(401).json({ error: 'Authentication required.' })
    return
  }
  if (req.auth.principalType === 'SUPER_ADMIN') {
    next()
    return
  }
  if (req.auth.principalType === 'ORGANISATION_ACCOUNT' && req.auth.organisationId === orgId) {
    next()
    return
  }
  res.status(403).json({ error: 'Forbidden. Cross-organisation access denied.' })
}
