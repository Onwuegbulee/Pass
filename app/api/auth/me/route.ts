import { NextResponse } from 'next/server'
import {
  getSessionFromCookies,
  sanitizeEventAccount,
  sanitizeOrganisationAccount,
  sanitizeSuperAdmin,
} from '@/lib/server/auth'

export async function GET() {
  const active = await getSessionFromCookies()
  if (!active) {
    return NextResponse.json({ authenticated: false }, { status: 401 })
  }
  return NextResponse.json({
    authenticated: true,
    principalType: active.principalType,
    session: {
      id: active.session.id,
      expiresAt: active.session.expiresAt,
      createdAt: active.session.createdAt,
      rememberMe: active.session.rememberMe,
    },
    superAdmin: active.superAdmin ? sanitizeSuperAdmin(active.superAdmin) : null,
    organisationAccount: active.organisationAccount
      ? sanitizeOrganisationAccount(active.organisationAccount)
      : null,
    eventAccount: active.eventAccount ? sanitizeEventAccount(active.eventAccount) : null,
  })
}
