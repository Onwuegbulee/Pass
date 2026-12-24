import { cookies } from 'next/headers'
import type { NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import type {
  EventAccount,
  OrganisationAccount,
  PrincipalType,
  SessionRecord,
  SuperAdminUser,
} from '@/lib/command-types'
import { generateOpaqueToken, hashToken } from './crypto'
import { readDb, writeDb } from './store'

export const SESSION_COOKIE_NAME = 'pass_session'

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
  rememberMe: boolean
  ip: string
  userAgent: string
}) {
  const db = readDb()
  const rawToken = generateOpaqueToken(32)
  const hours = params.rememberMe
    ? db.platformSettings.security.rememberMeDays * 24
    : db.platformSettings.security.sessionExpiryHours

  const now = new Date()
  const expires = new Date(now.getTime() + hours * 60 * 60 * 1000)

  const record: SessionRecord = {
    id: `ses-${randomUUID()}`,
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
  const session = db.sessions.find((s) => s.tokenHash === tokenHash)
  if (!session) return null
  if (session.revokedAt) return null
  if (new Date(session.expiresAt).getTime() <= Date.now()) return null

  if (session.principalType === 'SUPER_ADMIN') {
    const superAdmin = db.superAdminUsers.find((u) => u.id === session.principalId)
    if (!superAdmin) return null
    return { session, principalType: 'SUPER_ADMIN', superAdmin }
  }

  if (session.principalType === 'ORGANISATION_ACCOUNT') {
    const organisationAccount = (db.organisationAccounts ?? []).find((a) => a.id === session.principalId)
    if (!organisationAccount || organisationAccount.status !== 'Active') return null
    return { session, principalType: 'ORGANISATION_ACCOUNT', organisationAccount }
  }

  const eventAccount = db.eventAccounts.find((a) => a.id === session.principalId)
  if (!eventAccount || eventAccount.status !== 'Active') return null
  return { session, principalType: 'EVENT_ACCOUNT', eventAccount }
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
