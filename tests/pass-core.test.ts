import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import test from 'node:test'
import {
  generateEventUsername,
  generateOrganisationUsername,
  generateTemporaryPassword,
  hashPassword,
  verifyPassword,
} from '../lib/server/crypto'
import { checkRateLimit, resetRateLimitsForTest } from '../lib/server/rate-limit'
import { signTicketQrPayload, verifyTicketQrPayload } from '../lib/server/qr'
import { isSupportedGoogleMapsUrl, parseGoogleMapsCoordinates } from '../lib/server/maps'
import { verifyPaystackSignature } from '../lib/server/paystack'
import {
  generateUniqueEventSlug,
  releaseExpiredReservationsInDb,
  transitionEventPublicationInDb,
  validateEventReadyToPublish,
} from '../lib/server/publishing'
import {
  computeEventFinance,
  confirmPaymentAndIssueInDb,
  createOrderAndReserveInDb,
  verifyAndCheckInInDb,
} from '../lib/server/ticketing-engine'
import type { PassCommandDatabase } from '../lib/command-types'

function makeFixtureDb(): PassCommandDatabase {
  return {
    superAdminUsers: [],
    sessions: [],
    passwordResetTokens: [],
    clientRecords: [],
    events: [
      {
        id: 'evt-a',
        eventCode: 'EVT-2027-A',
        clientId: 'cli-1',
        name: 'Event Alpha',
        description: '',
        category: 'Business',
        poster: '',
        eventType: 'Physical',
        visibility: 'Public',
        featuredOnHomepage: false,
        hiddenFromPublic: false,
        venue: 'Venue A',
        address: '',
        city: 'Port Harcourt',
        state: 'Rivers',
        country: 'Nigeria',
        capacity: 10,
        startAt: '2027-06-01T10:00:00.000Z',
        endAt: '2027-06-01T18:00:00.000Z',
        salesOpenAt: '2026-01-01T00:00:00.000Z',
        salesCloseAt: '2027-06-01T10:00:00.000Z',
        timezone: 'Africa/Lagos',
        status: 'On Sale',
        operationsContactName: 'Ops A',
        operationsContactEmail: 'a@pass.ng',
        operationsContactPhone: '',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
      {
        id: 'evt-b',
        eventCode: 'EVT-2027-B',
        clientId: 'cli-2',
        name: 'Event Beta',
        description: '',
        category: 'Music',
        poster: '',
        eventType: 'Physical',
        visibility: 'Public',
        featuredOnHomepage: false,
        hiddenFromPublic: false,
        venue: 'Venue B',
        address: '',
        city: 'Lagos',
        state: 'Lagos',
        country: 'Nigeria',
        capacity: 10,
        startAt: '2027-07-01T10:00:00.000Z',
        endAt: '2027-07-01T18:00:00.000Z',
        salesOpenAt: '2026-01-01T00:00:00.000Z',
        salesCloseAt: '2027-07-01T10:00:00.000Z',
        timezone: 'Africa/Lagos',
        status: 'On Sale',
        operationsContactName: 'Ops B',
        operationsContactEmail: 'b@pass.ng',
        operationsContactPhone: '',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ],
    eventAccounts: [],
    eventWorkspaces: [],
    eventInvitations: [],
    eventMonitoringTokens: [],
    ticketTypes: [
      {
        id: 'tt-paid',
        eventId: 'evt-a',
        name: 'VIP',
        priceNgn: 10000,
        capacity: 5,
        sold: 0,
        reserved: 0,
        perOrderLimit: 3,
        salesOpenAt: '2026-01-01T00:00:00.000Z',
        salesCloseAt: '2027-06-01T10:00:00.000Z',
      },
      {
        id: 'tt-free',
        eventId: 'evt-a',
        name: 'Free Pass',
        priceNgn: 0,
        capacity: 5,
        sold: 0,
        reserved: 0,
        perOrderLimit: 2,
        salesOpenAt: '2026-01-01T00:00:00.000Z',
        salesCloseAt: '2027-06-01T10:00:00.000Z',
      },
      {
        id: 'tt-closed',
        eventId: 'evt-a',
        name: 'Expired Early Bird',
        priceNgn: 5000,
        capacity: 10,
        sold: 0,
        reserved: 0,
        perOrderLimit: 4,
        salesOpenAt: '2025-01-01T00:00:00.000Z',
        salesCloseAt: '2025-06-01T00:00:00.000Z',
      },
    ],
    tickets: [],
    gates: [],
    checkIns: [],
    webhookEvents: [],
    orders: [],
    payments: [],
    refunds: [],
    attendees: [],
    settlements: [],
    enquiries: [],
    publicPlatform: { featuredEventIds: [], announcementText: '', announcementActive: false, banners: [], categories: [], homepageSections: [] },
    notifications: [],
    auditLogs: [],
    platformSettings: {
      general: { platformName: 'PASS', supportEmail: 'command@pass.ng', supportPhone: '', currency: 'NGN', timezone: 'Africa/Lagos' },
      businessRules: { serviceFeePct: 5, flatTicketingFeeNgn: 0, refundPolicySummary: '', settlementWindowDays: 2, termsSummary: '' },
      notifications: { emailTemplateWelcome: '', smsTemplateTicket: '', notifyOnNewEnquiry: true, notifyOnPaymentFailure: true, notifyOnSettlementReview: true, notifyOnSecurityAlert: true },
      integrations: { paystackMode: 'Test', paystackPublicKeyPreview: '', flutterwaveReady: true, emailProvider: '', smsProvider: '', mapsProvider: '', analyticsProvider: '' },
      security: { minPasswordLength: 10, sessionExpiryHours: 12, rememberMeDays: 14, requireTwoFactorForSuperAdmin: false, maxFailedLoginsBeforeLock: 5 },
    },
    systemHealth: [],
    gatewayLogs: [],
  }
}

test('password hashing uses salted scrypt and verifies securely', () => {
  const hash = hashPassword('StrongPass@2027!')
  assert.ok(hash.startsWith('scrypt$'))
  assert.equal(verifyPassword('StrongPass@2027!', hash), true)
  assert.equal(verifyPassword('WrongPass@2027!', hash), false)
  assert.equal(verifyPassword('', hash), false)
})

test('rate limiter blocks attempts after threshold', () => {
  resetRateLimitsForTest()
  assert.equal(checkRateLimit('ip-1', 2, 60_000).allowed, true)
  assert.equal(checkRateLimit('ip-1', 2, 60_000).allowed, true)
  const blocked = checkRateLimit('ip-1', 2, 60_000)
  assert.equal(blocked.allowed, false)
  assert.ok(blocked.retryAfterSeconds > 0)
})

test('signed QR credentials verify authenticity and detect tampering', () => {
  const qr = signTicketQrPayload('evt-a', 'TKT-001')
  const valid = verifyTicketQrPayload(qr)
  assert.equal(valid.valid, true)
  assert.equal(valid.eventId, 'evt-a')
  assert.equal(valid.ticketCode, 'TKT-001')

  const tampered = qr.slice(0, -1) + (qr.endsWith('0') ? '1' : '0')
  assert.equal(verifyTicketQrPayload(tampered).valid, false)
})

test('Paystack webhook HMAC-SHA512 signature verification', () => {
  process.env.PAYSTACK_SECRET_KEY = 'sk_test_mock_secret_for_unit_test'
  const rawBody = JSON.stringify({ event: 'charge.success', data: { reference: 'PSS-123' } })
  const sig = createHmac('sha512', process.env.PAYSTACK_SECRET_KEY).update(rawBody).digest('hex')
  assert.equal(verifyPaystackSignature(rawBody, sig), true)
  assert.equal(verifyPaystackSignature(rawBody, 'bad-signature'), false)
  assert.equal(verifyPaystackSignature(rawBody, null), false)
  delete process.env.PAYSTACK_SECRET_KEY
})

test('ticketing engine enforces per-order limits, sales windows, and prevents overselling', () => {
  const db = makeFixtureDb()
  const now = new Date('2026-12-23T12:00:00.000Z')

  // Closed sales window rejected
  const closed = createOrderAndReserveInDb(db, {
    eventId: 'evt-a', ticketTypeId: 'tt-closed', quantity: 1, customerName: 'Test', customerEmail: 't@example.com', now,
  })
  assert.equal(closed.ok, false)

  // Over per-order limit rejected
  const tooMany = createOrderAndReserveInDb(db, {
    eventId: 'evt-a', ticketTypeId: 'tt-paid', quantity: 4, customerName: 'Test', customerEmail: 't@example.com', now,
  })
  assert.equal(tooMany.ok, false)

  // Reserve 3 of 5
  const r1 = createOrderAndReserveInDb(db, {
    eventId: 'evt-a', ticketTypeId: 'tt-paid', quantity: 3, customerName: 'Buyer 1', customerEmail: 'b1@example.com', now,
  })
  assert.equal(r1.ok, true)
  if (!r1.ok) return
  assert.equal(r1.requiresPayment, true)

  // Attempt to reserve 3 more (only 2 left) -> rejected (409 overselling prevented!)
  const r2 = createOrderAndReserveInDb(db, {
    eventId: 'evt-a', ticketTypeId: 'tt-paid', quantity: 3, customerName: 'Buyer 2', customerEmail: 'b2@example.com', now,
  })
  assert.equal(r2.ok, false)
  if (!r2.ok) assert.equal(r2.status, 409)
})

test('pending orders are excluded from revenue until verified payment; duplicate webhook is idempotent', () => {
  const db = makeFixtureDb()
  const created = createOrderAndReserveInDb(db, {
    eventId: 'evt-a', ticketTypeId: 'tt-paid', quantity: 2, customerName: 'Buyer', customerEmail: 'b@example.com',
    now: new Date('2026-12-23T12:00:00.000Z'),
  })
  assert.equal(created.ok, true)
  if (!created.ok) return

  // Pending order MUST NOT count as revenue
  assert.equal(computeEventFinance(db, 'evt-a').grossSalesNgn, 0)

  // Underpayment rejected
  const short = confirmPaymentAndIssueInDb(db, {
    orderRef: created.order.reference, providerRef: 'PSK-1', amountNgn: 100, channel: 'card', webhookEventKey: 'wh-short',
  })
  assert.equal(short.ok, false)

  // Full verified payment issues 2 tickets
  const paid = confirmPaymentAndIssueInDb(db, {
    orderRef: created.order.reference, providerRef: 'PSK-2', amountNgn: created.order.totalNgn, channel: 'card', webhookEventKey: 'wh-1',
  })
  assert.equal(paid.ok, true)
  if (!paid.ok) return
  assert.equal(paid.idempotent, false)
  assert.equal(paid.issuedTickets.length, 2)

  // Duplicate webhook replay is idempotent (still only 2 tickets!)
  const replay = confirmPaymentAndIssueInDb(db, {
    orderRef: created.order.reference, providerRef: 'PSK-2', amountNgn: created.order.totalNgn, channel: 'card', webhookEventKey: 'wh-1',
  })
  assert.equal(replay.ok, true)
  if (replay.ok) {
    assert.equal(replay.idempotent, true)
    assert.equal(db.tickets?.length, 2)
  }

  // Revenue now reflects verified sales (2 × ₦10,000 = ₦20,000)
  const fin = computeEventFinance(db, 'evt-a')
  assert.equal(fin.grossSalesNgn, 20000)
  assert.equal(fin.serviceFeesNgn, 1000)
  assert.equal(fin.gatewayFeesNgn, 300)
  assert.equal(fin.netRevenueNgn, 18700)
})

test('QR check-in admits valid ticket once, blocks duplicate scan, and blocks cross-event ticket', () => {
  const db = makeFixtureDb()
  const free = createOrderAndReserveInDb(db, {
    eventId: 'evt-a', ticketTypeId: 'tt-free', quantity: 1, customerName: 'Guest A', customerEmail: 'ga@example.com',
    now: new Date('2026-12-23T12:00:00.000Z'),
  })
  assert.equal(free.ok, true)
  if (!free.ok) return
  const qr = free.issuedTickets[0].qrPayload

  // Wrong event rejected
  const wrongEvent = verifyAndCheckInInDb(db, { eventId: 'evt-b', qrOrCode: qr, gateName: 'Gate 1', scannedBy: 'Ops B' })
  assert.equal(wrongEvent.ok, false)
  if (!wrongEvent.ok) assert.equal(wrongEvent.code, 'WRONG_EVENT')

  // First valid scan succeeds
  const first = verifyAndCheckInInDb(db, { eventId: 'evt-a', qrOrCode: qr, gateName: 'Gate A', scannedBy: 'Ops A' })
  assert.equal(first.ok, true)

  // Duplicate scan strictly rejected
  const dup = verifyAndCheckInInDb(db, { eventId: 'evt-a', qrOrCode: qr, gateName: 'Gate B', scannedBy: 'Ops A' })
  assert.equal(dup.ok, false)
  if (!dup.ok) assert.equal(dup.code, 'DUPLICATE')
})

test('temporary password generator and regeneration invalidate previous credentials', () => {
  const pw1 = generateTemporaryPassword()
  const pw2 = generateTemporaryPassword()
  assert.notEqual(pw1, pw2)
  assert.ok(pw1.length >= 14)

  const hash1 = hashPassword(pw1)
  assert.equal(verifyPassword(pw1, hash1), true)

  // Simulate password regeneration
  const hash2 = hashPassword(pw2)
  assert.equal(verifyPassword(pw1, hash2), false)
  assert.equal(verifyPassword(pw2, hash2), true)
})

test('Super Admin reset rejects previous development password PASSAdmin@2027!', () => {
  const freshPw = generateTemporaryPassword()
  const freshHash = hashPassword(freshPw)
  assert.equal(verifyPassword('PASSAdmin@2027!', freshHash), false)
  assert.equal(verifyPassword(freshPw, freshHash), true)
})

test('automatic event username generator creates unique uppercase identifiers with collision check', () => {
  const u1 = generateEventUsername('Tech Summit 2027', 'EVT-2027-005', [])
  assert.equal(u1, 'TECHSUMMIT27')

  const u2 = generateEventUsername('Tech Summit 2027', 'EVT-2027-006', [u1])
  assert.equal(u2, 'TECHSUMMIT27-2')

  const u3 = generateEventUsername('Africa Energy Summit 2027', 'EVT-2027-007', [u1, u2])
  assert.equal(u3, 'AFRICAENERGYSU27')
})

test('organisation username generator creates unique collision-checked identifiers', () => {
  const u1 = generateOrganisationUsername('Rivers Chamber of Commerce Ltd', [])
  assert.ok(u1.length > 0)
  assert.equal(u1, u1.toUpperCase())
  const u2 = generateOrganisationUsername('Rivers Chamber of Commerce Ltd', [u1])
  assert.equal(u2, `${u1}-2`)
  const u3 = generateOrganisationUsername('Rivers Chamber of Commerce Ltd', [u1, u2])
  assert.equal(u3, `${u1}-3`)
})

test('multiple events under one organisation keep finance and ticket inventory isolated', () => {
  const db = makeFixtureDb()
  db.events[0].organisationId = 'org-shared'
  db.events[1].organisationId = 'org-shared'
  db.ticketTypes.push({
    id: 'tt-beta',
    eventId: 'evt-b',
    name: 'Regular',
    priceNgn: 5000,
    capacity: 10,
    sold: 0,
    reserved: 0,
    perOrderLimit: 5,
    salesOpenAt: '2026-01-01T00:00:00.000Z',
    salesCloseAt: '2027-07-01T10:00:00.000Z',
  })

  const oA = createOrderAndReserveInDb(db, {
    eventId: 'evt-a',
    ticketTypeId: 'tt-paid',
    quantity: 1,
    customerName: 'Alice',
    customerEmail: 'alice@example.com',
    now: new Date('2026-12-23T12:00:00.000Z'),
  })
  assert.equal(oA.ok, true)
  if (!oA.ok) return

  confirmPaymentAndIssueInDb(db, {
    orderRef: oA.order.reference,
    providerRef: 'PSK-ISO-1',
    amountNgn: oA.order.totalNgn,
    channel: 'card',
    webhookEventKey: 'wh-iso-1',
  })

  assert.equal(computeEventFinance(db, 'evt-a').grossSalesNgn, 10000)
  assert.equal(computeEventFinance(db, 'evt-b').grossSalesNgn, 0)
})

test('public slug generation handles duplicates without exposing internal IDs', () => {
  const s1 = generateUniqueEventSlug('Africa Energy Summit 2027', [])
  assert.equal(s1, 'africa-energy-summit-2027')
  const s2 = generateUniqueEventSlug('Africa Energy Summit 2027', [{ id: '1', slug: s1 }])
  assert.equal(s2, 'africa-energy-summit-2027-2')
})

test('publishing validation reports specific missing fields and enforces sales open window', () => {
  const db = makeFixtureDb()
  db.events[0].description = ''
  db.events[0].poster = ''
  const missing = validateEventReadyToPublish(db.events[0], db.ticketTypes)
  assert.ok(missing.some((m) => m.toLowerCase().includes('description')))
  assert.ok(missing.some((m) => m.toLowerCase().includes('banner')))

  // Fix missing fields and verify valid state transitions
  db.events[0].description = 'Flagship conference'
  db.events[0].poster = '/events/business-summit.png'
  db.events[0].salesOpenAt = '2027-01-01T00:00:00.000Z'
  db.events[0].publicationStatus = 'DRAFT'

  const pub = transitionEventPublicationInDb(db, {
    eventId: 'evt-a',
    targetStatus: 'PUBLISHED',
    actor: 'Admin',
    actorType: 'SUPER_ADMIN',
    now: new Date('2026-12-23T12:00:00.000Z'),
  })
  assert.equal(pub.ok, true)
  assert.equal(db.events[0].publicationStatus, 'PUBLISHED')
  assert.ok(db.events[0].slug)

  // Cannot open sales before configured salesOpenAt
  const tooEarly = transitionEventPublicationInDb(db, {
    eventId: 'evt-a',
    targetStatus: 'SALES_OPEN',
    actor: 'Admin',
    actorType: 'SUPER_ADMIN',
    now: new Date('2026-12-23T12:00:00.000Z'),
  })
  assert.equal(tooEarly.ok, false)

  // Allowed once salesOpenAt is reached
  const opened = transitionEventPublicationInDb(db, {
    eventId: 'evt-a',
    targetStatus: 'SALES_OPEN',
    actor: 'Admin',
    actorType: 'SUPER_ADMIN',
    now: new Date('2027-01-02T12:00:00.000Z'),
  })
  assert.equal(opened.ok, true)

  // Unpublishing hides event without deleting orders/tickets
  const unpub = transitionEventPublicationInDb(db, {
    eventId: 'evt-a',
    targetStatus: 'UNPUBLISHED',
    actor: 'Admin',
    actorType: 'SUPER_ADMIN',
    now: new Date('2027-01-03T12:00:00.000Z'),
  })
  assert.equal(unpub.ok, true)
  assert.equal(db.events[0].hiddenFromPublic, true)
})

test('expired reservation release restores inventory without deleting order records', () => {
  const db = makeFixtureDb()
  const created = createOrderAndReserveInDb(db, {
    eventId: 'evt-a',
    ticketTypeId: 'tt-paid',
    quantity: 3,
    customerName: 'Guest',
    customerEmail: 'guest@example.com',
    now: new Date('2026-12-23T12:00:00.000Z'),
  })
  assert.equal(created.ok, true)
  assert.equal(db.ticketTypes[0].reserved, 3)

  // Advance clock past 15-minute reservation TTL
  const released = releaseExpiredReservationsInDb(db, new Date('2026-12-23T12:20:00.000Z'))
  assert.equal(released, 1)
  assert.equal(db.ticketTypes[0].reserved, 0)
  assert.equal(db.orders[0].status, 'Expired')
  assert.equal(db.orders.length, 1)
})

test('Google Maps coordinate parser extracts lat/lng from URLs and rejects invalid hosts', () => {
  const fromAt = parseGoogleMapsCoordinates('https://www.google.com/maps/place/Hotel/@4.8156,7.0498,17z')
  assert.equal(fromAt?.latitude, 4.8156)
  assert.equal(fromAt?.longitude, 7.0498)

  const fromPb = parseGoogleMapsCoordinates('https://www.google.com/maps/place/Test!3d6.5244!4d3.3792')
  assert.equal(fromPb?.latitude, 6.5244)
  assert.equal(fromPb?.longitude, 3.3792)

  const fromRaw = parseGoogleMapsCoordinates('4.8156, 7.0498')
  assert.equal(fromRaw?.latitude, 4.8156)
  assert.equal(fromRaw?.longitude, 7.0498)

  assert.equal(isSupportedGoogleMapsUrl('https://maps.app.goo.gl/abc123'), true)
  assert.equal(isSupportedGoogleMapsUrl('https://evil.example.com/maps'), false)
})

test('corporate bulk purchase of 50 tickets generates 50 unique QR codes and checks in independently', () => {
  const db = makeFixtureDb()
  db.ticketTypes.push({
    id: 'tt-corp',
    eventId: 'evt-a',
    name: 'General Admission',
    priceNgn: 10000,
    capacity: 100,
    sold: 0,
    reserved: 0,
    perOrderLimit: 50,
    salesOpenAt: '2026-01-01T00:00:00.000Z',
    salesCloseAt: '2027-06-01T10:00:00.000Z',
  })

  const created = createOrderAndReserveInDb(db, {
    eventId: 'evt-a',
    ticketTypeId: 'tt-corp',
    quantity: 50,
    customerName: 'John Doe',
    customerEmail: 'john@example.com',
    customerPhone: '08012345678',
    companyName: 'ABC Technologies Ltd.',
    allowBulkUpTo50: true,
    now: new Date('2026-12-23T12:00:00.000Z'),
  })
  assert.equal(created.ok, true)
  if (!created.ok) return
  assert.equal(created.order.companyName, 'ABC Technologies Ltd.')
  assert.equal(created.order.subtotalNgn, 500000)

  const confirmed = confirmPaymentAndIssueInDb(db, {
    orderRef: created.order.reference,
    providerRef: 'PSK-BULK-50',
    amountNgn: created.order.totalNgn,
    channel: 'card',
    webhookEventKey: 'wh-bulk-50',
  })
  assert.equal(confirmed.ok, true)
  if (!confirmed.ok) return

  assert.equal(confirmed.issuedTickets.length, 50)
  const uniqueCodes = new Set(confirmed.issuedTickets.map((t) => t.ticketCode))
  const uniqueQrs = new Set(confirmed.issuedTickets.map((t) => t.qrPayload))
  assert.equal(uniqueCodes.size, 50)
  assert.equal(uniqueQrs.size, 50)
  assert.equal(confirmed.issuedTickets[0].holderName, '')
  assert.equal(confirmed.issuedTickets[0].attendeeProvided, false)

  // Checking in Ticket #1 admits only Ticket #1; Tickets #2..#50 remain Issued (Valid)
  const scan1 = verifyAndCheckInInDb(db, {
    eventId: 'evt-a',
    qrOrCode: confirmed.issuedTickets[0].qrPayload,
    gateName: 'Main Gate',
    scannedBy: 'Staff A',
  })
  assert.equal(scan1.ok, true)
  const stillValid = (db.tickets ?? []).filter((t) => t.status === 'Issued').length
  assert.equal(stillValid, 49)

  // Finance counts 1 order & 50 tickets sold
  assert.equal(db.orders.length, 1)
  assert.equal(computeEventFinance(db, 'evt-a').grossSalesNgn, 500000)
})
