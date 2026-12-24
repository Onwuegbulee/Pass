import { cookies } from 'next/headers'
import type { NextRequest } from 'next/server'
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import type {
  EventAccount,
  OrganisationAccount,
  PrincipalType,
  SessionRecord,
  SuperAdminUser,
} from '@/lib/command-types'
import { hashToken } from './crypto'
import { readDb, writeDb } from './store'

export const SESSION_COOKIE_NAME = 'pass_session'

function getSessionSecret(): string {
  return (
    process.env.PASS_SESSION_SECRET ||
    process.env.PASS_SUPER_ADMIN_PASSWORD ||
    'pass-dev-session-secret-configure-PASS_SESSION_SECRET'
  )
}

interface SignedSessionPayload {
  sid: string
  pt: PrincipalType
  pid: string
  oid?: string
  eid?: string
  sv: number // sessionVersion for immediate server-side revocation
  iat: number
  exp: number
  rm: boolean
}

function signSessionPayload(payload: SignedSessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const sig = createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url')
  return `PSS1.${encoded}.${sig}`
}

function verifySignedSessionToken(rawToken: string): SignedSessionPayload | null {
  const parts = rawToken.split('.')
  if (parts.length !== 3 || parts[0] !== 'PSS1') return null
  const [, encoded, providedSig] = parts
  if (!encoded || !providedSig) return null

  const expectedSig = createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url')
  const a = Buffer.from(providedSig, 'utf8')
  const b = Buffer.from(expectedSig, 'utf8')
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedSessionPayload
    if (!parsed?.sid || !parsed?.pt || !parsed?.pid || !parsed?.exp) return null
    if (parsed.exp <= Date.now()) return null
    return parsed
  } catch {
    return null
  }
}

export interface ActiveAuth {
  session: SessionRecord
  principalType: PrincipalType
  superAdmin?: SuperAdminUser
  organisationAccount?: OrganisationAccount
  eventAccount?: EventAccount
}

export function getClientMeta(req?: NextRequest | Request) {
  if (!req) return { ip: '127.0.0.1', userAgent: 'Unknown' }
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1'
  const userAgent = req.headers.get('user-agent')?.slice(0, 120) || 'Browser'
  return { ip, userAgent }
}

export function createSession(params: {
  principalType: PrincipalType
  principalId: string
  organisationId?: string
  eventId?: string
  sessionVersion?: number
  rememberMe: boolean
  ip: string
  userAgent: string
}) {
  const db = readDb()
  const hours = params.rememberMe
    ? db.platformSettings.security.rememberMeDays * 24
    : db.platformSettings.security.sessionExpiryHours

  const now = new Date()
  const expires = new Date(now.getTime() + hours * 60 * 60 * 1000)
  const sessionId = `ses-${randomUUID()}`

  const rawToken = signSessionPayload({
    sid: sessionId,
    pt: params.principalType,
    pid: params.principalId,
    oid: params.organisationId,
    eid: params.eventId,
    sv: params.sessionVersion ?? 1,
    iat: now.getTime(),
    exp: expires.getTime(),
    rm: params.rememberMe,
  })

  const record: SessionRecord = {
    id: sessionId,
    tokenHash: hashToken(rawToken),
    principalType: params.principalType,
    principalId: params.principalId,
    organisationId: params.organisationId,
    eventId: params.eventId,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    lastActiveAt: now.toISOString(),
    ip: params.ip,
    userAgent: params.userAgent,
    rememberMe: params.rememberMe,
    revokedAt: null,
  }

  db.sessions.unshift(record)
  writeDb(db)
  return { rawToken, record, maxAgeSeconds: hours * 60 * 60 }
}

export async function getActiveAuthFromToken(rawToken: string | undefined): Promise<ActiveAuth | null> {
  if (!rawToken) return null
  const db = readDb()
  const tokenHash = hashToken(rawToken)
  const storedSession = db.sessions.find((s) => s.tokenHash === tokenHash)

  // If the session record exists locally and has been revoked/expired, reject immediately.
  if (storedSession) {
    if (storedSession.revokedAt) return null
    if (new Date(storedSession.expiresAt).getTime() <= Date.now()) return null
  }

  // Prefer signed stateless token verification so sessions stay valid across Vercel serverless instances.
  const signed = verifySignedSessionToken(rawToken)
  const effectiveSession: SessionRecord | null =
    storedSession ??
    (signed
      ? {
          id: signed.sid,
          tokenHash,
          principalType: signed.pt,
          principalId: signed.pid,
          organisationId: signed.oid,
          eventId: signed.eid,
          createdAt: new Date(signed.iat).toISOString(),
          expiresAt: new Date(signed.exp).toISOString(),
          lastActiveAt: new Date().toISOString(),
          ip: 'serverless',
          userAgent: 'Verified Signed Session',
          rememberMe: signed.rm,
          revokedAt: null,
        }
      : null)

  if (!effectiveSession) return null

  if (effectiveSession.principalType === 'SUPER_ADMIN') {
    const superAdmin = db.superAdminUsers.find((u) => u.id === effectiveSession.principalId)
    if (!superAdmin || superAdmin.active === false) return null
    if (signed && (superAdmin.sessionVersion ?? 1) !== (signed.sv ?? 1)) return null
    return { session: effectiveSession, principalType: 'SUPER_ADMIN', superAdmin }
  }

  if (effectiveSession.principalType === 'ORGANISATION_ACCOUNT') {
    const organisationAccount = (db.organisationAccounts ?? []).find(
      (a) => a.id === effectiveSession.principalId,
    )
    if (!organisationAccount || organisationAccount.status !== 'Active') return null
    if (signed && (organisationAccount.sessionVersion ?? 1) !== (signed.sv ?? 1)) return null
    return {
      session: effectiveSession,
      principalType: 'ORGANISATION_ACCOUNT',
      organisationAccount,
    }
  }

  const eventAccount = db.eventAccounts.find((a) => a.id === effectiveSession.principalId)
  if (!eventAccount || eventAccount.status !== 'Active') return null
  if (signed && (eventAccount.sessionVersion ?? 1) !== (signed.sv ?? 1)) return null
  return { session: effectiveSession, principalType: 'EVENT_ACCOUNT', eventAccount }
}

export async function getSessionFromCookies(): Promise<ActiveAuth | null> {
  const store = await cookies()
  const raw = store.get(SESSION_COOKIE_NAME)?.value
  return getActiveAuthFromToken(raw)
}

export function revokeSessionByToken(rawToken: string | undefined) {
  if (!rawToken) return
  const db = readDb()
  const tokenHash = hashToken(rawToken)
  const s = db.sessions.find((rec) => rec.tokenHash === tokenHash)
  if (s && !s.revokedAt) {
    s.revokedAt = new Date().toISOString()
    writeDb(db)
  }
}

export function revokeAllEventSessions(eventId: string) {
  const db = readDb()
  const now = new Date().toISOString()
  let count = 0
  for (const s of db.sessions) {
    if (s.principalType === 'EVENT_ACCOUNT' && s.eventId === eventId && !s.revokedAt) {
      s.revokedAt = now
      count++
    }
  }
  writeDb(db)
  return count
}

export function revokeAllOrganisationSessions(organisationId: string) {
  const db = readDb()
  const now = new Date().toISOString()
  let count = 0
  const acc = (db.organisationAccounts ?? []).find((a) => a.organisationId === organisationId)
  if (acc) {
    acc.sessionVersion = (acc.sessionVersion ?? 1) + 1
  }
  for (const s of db.sessions) {
    if (s.principalType === 'ORGANISATION_ACCOUNT' && s.organisationId === organisationId && !s.revokedAt) {
      s.revokedAt = now
      count++
    }
  }
  writeDb(db)
  return count
}

export function sanitizeOrganisationAccount(a: OrganisationAccount) {
  return {
    id: a.id,
    accountCode: a.accountCode,
    organisationId: a.organisationId,
    username: a.username,
    status: a.status,
    failedLoginAttempts: a.failedLoginAttempts,
    lastLoginAt: a.lastLoginAt,
    createdAt: a.createdAt,
    loginHistory: a.loginHistory,
  }
}

export function sanitizeSuperAdmin(u: SuperAdminUser) {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    fullName: u.fullName,
    role: u.role,
    permissions: u.permissions ?? ['SUPER_ADMIN'],
    mustChangePassword: Boolean(u.mustChangePassword),
    twoFactorEnabled: u.twoFactorEnabled,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
    loginHistory: u.loginHistory,
  }
}

export function sanitizeEventAccount(a: EventAccount) {
  return {
    id: a.id,
    accountCode: a.accountCode,
    eventId: a.eventId,
    loginIdentifier: a.loginIdentifier,
    designatedContactName: a.designatedContactName,
    designatedContactEmail: a.designatedContactEmail,
    designatedContactPhone: a.designatedContactPhone,
    status: a.status,
    failedLoginAttempts: a.failedLoginAttempts,
    lastLoginAt: a.lastLoginAt,
    createdAt: a.createdAt,
    activatedAt: a.activatedAt,
    loginHistory: a.loginHistory,
  }
}
