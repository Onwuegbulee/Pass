import { NextResponse, type NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import { getClientMeta, getSessionFromCookies, sanitizeEventAccount } from '@/lib/server/auth'
import {
  generateEventCode,
  generateEventUsername,
  generateTemporaryPassword,
  hashPassword,
} from '@/lib/server/crypto'
import { addAudit, withDbTransaction } from '@/lib/server/store'
import type { CommandEvent, EventAccount, EventWorkspace } from '@/lib/command-types'

export async function POST(req: NextRequest) {
  const active = await getSessionFromCookies()
  if (!active || active.principalType !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  try {
    const body = await req.json()
    const client = body?.client ?? {}
    const eventInput = body?.event ?? {}
    const opsContact = body?.opsContact ?? {}
    const sourceEnquiryId = body?.sourceEnquiryId as string | undefined

    if (!client.name?.trim() || !client.contactName?.trim() || !client.email?.trim()) {
      return NextResponse.json({ error: 'Client organisation, contact name, and email are required.' }, { status: 400 })
    }
    if (!eventInput.name?.trim() || !eventInput.venue?.trim() || !eventInput.startAt) {
      return NextResponse.json({ error: 'Event name, venue, and start date are required.' }, { status: 400 })
    }
    if (!opsContact.name?.trim() || !opsContact.email?.trim()) {
      return NextResponse.json({ error: 'Designated Operations contact name and email are required.' }, { status: 400 })
    }

    const { ip, userAgent } = getClientMeta(req)
    const nowIso = new Date().toISOString()

    // Atomic transaction: Event + Internal Client Record + Event-Owned Account + Workspace
    // If any step fails, nothing is committed.
    const result = await withDbTransaction((db) => {
      // 1. Internal Client Record ONLY (organisers/clients have NO login accounts)
      let clientRec = db.clientRecords.find(
        (c) => c.email.toLowerCase() === String(client.email).trim().toLowerCase(),
      )
      if (!clientRec) {
        clientRec = {
          id: `cli-${randomUUID().slice(0, 8)}`,
          name: String(client.name).trim(),
          contactName: String(client.contactName).trim(),
          email: String(client.email).trim(),
          phone: String(client.phone ?? '').trim(),
          notes: String(client.notes ?? '').trim(),
          createdAt: nowIso,
        }
        db.clientRecords.unshift(clientRec)
      }

      // 2. Event Record + Unique Event ID
      const eventCode = generateEventCode(db.events.length + 1)
      const eventId = `evt-${randomUUID().slice(0, 8)}`
      const newEvent: CommandEvent = {
        id: eventId,
        eventCode,
        clientId: clientRec.id,
        name: String(eventInput.name).trim(),
        description: String(eventInput.description ?? '').trim(),
        category: String(eventInput.category ?? 'Business'),
        poster: String(eventInput.poster ?? '/events/business-summit.png'),
        eventType: eventInput.eventType ?? 'Physical',
        visibility: eventInput.visibility ?? 'Public',
        featuredOnHomepage: false,
        hiddenFromPublic: false,
        venue: String(eventInput.venue).trim(),
        address: String(eventInput.address ?? '').trim(),
        city: String(eventInput.city ?? 'Port Harcourt').trim(),
        state: String(eventInput.state ?? 'Rivers State').trim(),
        country: String(eventInput.country ?? 'Nigeria').trim(),
        capacity: Math.max(1, Number(eventInput.capacity) || 500),
        startAt: String(eventInput.startAt),
        endAt: String(eventInput.endAt ?? eventInput.startAt),
        salesOpenAt: String(eventInput.salesOpenAt ?? nowIso),
        salesCloseAt: String(eventInput.salesCloseAt ?? eventInput.startAt),
        timezone: String(eventInput.timezone ?? 'Africa/Lagos'),
        status: 'Created',
        operationsContactName: String(opsContact.name).trim(),
        operationsContactEmail: String(opsContact.email).trim(),
        operationsContactPhone: String(opsContact.phone ?? '').trim(),
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      db.events.unshift(newEvent)

      // 3. Automatically create ONE Event-Owned Account with a hashed temporary password
      // Plaintext temporary password is NEVER stored in the database.
      const accountId = `acc-${randomUUID().slice(0, 8)}`
      const accountCode = `ACC-${eventCode}`
      const loginIdentifier = generateEventUsername(
        newEvent.name,
        eventCode,
        db.eventAccounts.map((a) => a.loginIdentifier),
      )
      const temporaryPassword = generateTemporaryPassword()
      const newAccount: EventAccount = {
        id: accountId,
        accountCode,
        eventId,
        loginIdentifier,
        designatedContactName: newEvent.operationsContactName,
        designatedContactEmail: newEvent.operationsContactEmail,
        designatedContactPhone: newEvent.operationsContactPhone,
        status: 'Active',
        passwordHash: hashPassword(temporaryPassword),
        failedLoginAttempts: 0,
        lastLoginAt: null,
        createdAt: nowIso,
        activatedAt: nowIso,
        loginHistory: [],
      }
      db.eventAccounts.unshift(newAccount)

      // 4. Automatically create ONE dedicated Operations Workspace
      const newWorkspace: EventWorkspace = {
        id: `ws-${randomUUID().slice(0, 8)}`,
        eventId,
        accountId,
        status: 'Setup',
        ticketingProgressPct: 25,
        setupChecklist: [
          { id: 'chk-1', label: 'Event created & internal client record linked', done: true },
          { id: 'chk-2', label: 'Event-owned account & workspace provisioned', done: true },
          { id: 'chk-3', label: 'Ticket categories & inventory configured', done: false },
          { id: 'chk-4', label: 'Public listing & gate scanners verified', done: false },
        ],
        lastActivityAt: nowIso,
        createdAt: nowIso,
      }
      db.eventWorkspaces.unshift(newWorkspace)

      // 5. Mark source enquiry Converted if created from Enquiries
      if (sourceEnquiryId) {
        const enq = db.enquiries.find((e) => e.id === sourceEnquiryId)
        if (enq) {
          enq.status = 'Converted'
          enq.convertedEventId = eventId
          enq.history.unshift({
            at: nowIso,
            actor: active.superAdmin?.fullName ?? 'Super Admin',
            note: `Converted to ${eventCode} (${newEvent.name}).`,
          })
        }
      }

      db.notifications.unshift({
        id: `n-${randomUUID().slice(0, 6)}`,
        title: `Event Created: ${eventCode}`,
        body: `${newEvent.name} provisioned automatically with Event Account ${accountCode}.`,
        read: false,
        createdAt: nowIso,
        href: `/superadmin/events/${eventId}`,
      })

      addAudit(db, {
        actor: active.superAdmin?.fullName ?? 'Super Admin',
        actorType: 'SUPER_ADMIN',
        action: 'Created event, auto-provisioned Event Account & Operations Workspace',
        resource: `${eventCode} (${newEvent.name})`,
        eventId,
        afterValue: `Account: ${accountCode} | Login: ${loginIdentifier} | Status: Active`,
        ip,
        userAgent,
        outcome: 'Success',
      })

      return { newEvent, newAccount, newWorkspace, temporaryPassword, clientRec }
    })

    // IMPORTANT BUSINESS RULE: No credentials email is EVER sent to the organiser.
    return NextResponse.json({
      ok: true,
      event: result.newEvent,
      account: sanitizeEventAccount(result.newAccount),
      workspace: result.newWorkspace,
      emailSentToOrganiser: false,
      // One-time credential payload returned only on creation for internal PASS use.
      credentials: {
        eventName: result.newEvent.name,
        eventCode: result.newEvent.eventCode,
        organiserName: result.clientRec.name,
        organiserEmail: result.clientRec.email,
        accountId: result.newAccount.id,
        accountCode: result.newAccount.accountCode,
        username: result.newAccount.loginIdentifier,
        temporaryPassword: result.temporaryPassword,
        loginUrl: '/login',
        workspaceUrl: `/workspace/${result.newEvent.id}`,
        status: result.newAccount.status,
      },
    })
  } catch {
    return NextResponse.json({ error: 'Could not create event. Transaction rolled back.' }, { status: 500 })
  }
}
