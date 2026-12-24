import { NextResponse, type NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import type { Organisation, OrganisationAccount } from '@/lib/command-types'
import {
  getClientMeta,
  getSessionFromCookies,
  sanitizeOrganisationAccount,
} from '@/lib/server/auth'
import {
  generateOrganisationCode,
  generateOrganisationUsername,
  generateTemporaryPassword,
  hashPassword,
} from '@/lib/server/crypto'
import { addAudit, readDb, withDbTransaction } from '@/lib/server/store'

async function requireSuperAdmin() {
  const active = await getSessionFromCookies()
  if (
    !active ||
    active.principalType !== 'SUPER_ADMIN' ||
    !active.superAdmin?.permissions?.includes('SUPER_ADMIN')
  ) {
    return null
  }
  return active
}

export async function GET() {
  const active = await requireSuperAdmin()
  if (!active) {
    return NextResponse.json({ error: 'Unauthorised. SUPER_ADMIN required.' }, { status: 401 })
  }

  const db = readDb()
  const organisations = db.organisations ?? []
  const accounts = db.organisationAccounts ?? []

  return NextResponse.json({
    organisations: organisations.map((org) => {
      const account = accounts.find((a) => a.organisationId === org.id)
      const eventsCount = db.events.filter((e) => e.organisationId === org.id).length
      return {
        ...org,
        eventsCount,
        account: account ? sanitizeOrganisationAccount(account) : null,
      }
    }),
  })
}

/**
 * Creates a client Organisation + its single OrganisationAccount + default settings
 * atomically in a single transaction.
 * Accepts ONLY the 4 required fields: name, contactName, email, phone.
 * NEVER sends credentials or activation emails to the client.
 */
export async function POST(req: NextRequest) {
  const active = await requireSuperAdmin()
  if (!active || !active.superAdmin) {
    return NextResponse.json({ error: 'Unauthorised. SUPER_ADMIN required.' }, { status: 401 })
  }

  const { ip, userAgent } = getClientMeta(req)

  try {
    const body = await req.json()
    const name = String(body?.name ?? '').trim()
    const contactName = String(body?.contactName ?? '').trim()
    const email = String(body?.email ?? '').trim().toLowerCase()
    const phone = String(body?.phone ?? '').trim()

    if (!name || !contactName || !email || !email.includes('@') || !phone) {
      return NextResponse.json(
        {
          error:
            'All four fields are required: Client Organisation Name, Contact Person\'s Name, Client\'s Email Address, and Client\'s Phone Number.',
        },
        { status: 400 },
      )
    }

    const result = await withDbTransaction((db) => {
      if (!Array.isArray(db.organisations)) db.organisations = []
      if (!Array.isArray(db.organisationAccounts)) db.organisationAccounts = []

      const duplicate = db.organisations.find(
        (o) => o.email.toLowerCase() === email || o.name.toLowerCase() === name.toLowerCase(),
      )
      if (duplicate) {
        return {
          ok: false as const,
          status: 409,
          error: `An organisation with that name or email already exists (${duplicate.orgCode}).`,
        }
      }

      const nowIso = new Date().toISOString()
      const seq = db.organisations.length + 1
      const orgCode = generateOrganisationCode(seq)
      const orgId = `org-${randomUUID().slice(0, 8)}`
      const existingUsernames = db.organisationAccounts.map((a) => a.username)
      const username = generateOrganisationUsername(name, existingUsernames)
      const temporaryPassword = generateTemporaryPassword()

      const organisation: Organisation = {
        id: orgId,
        orgCode,
        name,
        contactName,
        email,
        phone,
        settings: {
          timezone: db.platformSettings.general.timezone || 'Africa/Lagos',
          currency: 'NGN',
          defaultServiceFeePct: db.platformSettings.businessRules.serviceFeePct ?? 5.0,
          notifyOnOrder: true,
          notifyOnDispute: true,
          notifyOnRefund: true,
          internalNotes: '',
        },
        createdAt: nowIso,
        updatedAt: nowIso,
      }

      const account: OrganisationAccount = {
        id: `orgacc-${randomUUID().slice(0, 8)}`,
        accountCode: `ACC-${orgCode}`,
        organisationId: orgId,
        username,
        status: 'Active',
        passwordHash: hashPassword(temporaryPassword),
        failedLoginAttempts: 0,
        lastLoginAt: null,
        createdAt: nowIso,
        loginHistory: [],
      }

      db.organisations.unshift(organisation)
      db.organisationAccounts.unshift(account)

      addAudit(db, {
        actor: active.superAdmin!.fullName,
        actorType: 'SUPER_ADMIN',
        action: `Created organisation ${organisation.name} and auto-provisioned account ${account.username}`,
        resource: `${organisation.orgCode} / ${account.accountCode}`,
        afterValue: `Status: Active; Email sent: NO (internal credentials only)`,
        ip,
        userAgent,
        outcome: 'Success',
      })

      return {
        ok: true as const,
        organisation,
        account: sanitizeOrganisationAccount(account),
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
      }
    })

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }

    return NextResponse.json(result, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Unable to create organisation.' }, { status: 500 })
  }
}
