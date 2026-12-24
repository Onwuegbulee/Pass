import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import type {
  CommandAuditLog,
  Organisation,
  OrganisationAccount,
  PassCommandDatabase,
} from '@/lib/command-types'
import { generateOrganisationCode, generateOrganisationUsername, hashPassword } from './crypto'
import { generateUniqueEventSlug } from './publishing'

function resolveStoreLocation(): { dataDir: string; storePath: string } {
  if (process.env.PASS_DATA_DIR) {
    const dir = process.env.PASS_DATA_DIR
    return { dataDir: dir, storePath: join(dir, 'pass-command-store.json') }
  }
  // On Vercel / AWS Lambda serverless runtimes, process.cwd() (/var/task) is read-only.
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    const dir = join(tmpdir(), 'pass-data')
    return { dataDir: dir, storePath: join(dir, 'pass-command-store.json') }
  }
  const dir = join(process.cwd(), '.data')
  return { dataDir: dir, storePath: join(dir, 'pass-command-store.json') }
}

const { dataDir: DATA_DIR, storePath: STORE_PATH } = resolveStoreLocation()
const GLOBAL_STORE_KEY = '__PASS_IN_MEMORY_DB__'

function getMemoryDb(): PassCommandDatabase | null {
  return (globalThis as Record<string, unknown>)[GLOBAL_STORE_KEY] as PassCommandDatabase | null ?? null
}

function setMemoryDb(db: PassCommandDatabase): void {
  ;(globalThis as Record<string, unknown>)[GLOBAL_STORE_KEY] = db
}

function safeWriteFile(db: PassCommandDatabase): void {
  setMemoryDb(db)
  try {
    if (!existsSync(DATA_DIR)) {
      mkdirSync(DATA_DIR, { recursive: true })
    }
    writeFileSync(STORE_PATH, JSON.stringify(db, null, 2), 'utf8')
  } catch (err) {
    // Log error code only — never dump DB contents or secrets.
    const code = (err as NodeJS.ErrnoException)?.code ?? 'WRITE_ERROR'
    console.warn(`[PASS store] Persistent file write skipped (${code}); using in-memory store for this instance. Configure DATABASE_URL for durable multi-instance persistence.`)
  }
}

function seedDatabase(): PassCommandDatabase {
  const now = new Date().toISOString()

  // Initial Super Admin is provisioned strictly via server-side environment variables
  // or `scripts/seed-superadmin.mjs` (never hardcoded in frontend or source code).
  const adminEmail = process.env.PASS_SUPER_ADMIN_EMAIL
  const adminPassword = process.env.PASS_SUPER_ADMIN_PASSWORD

  return {
    superAdminUsers:
      adminEmail && adminPassword
        ? [
            {
              id: 'sa-owner-1',
              username: 'superadmin',
              email: adminEmail.toLowerCase(),
              fullName: 'PASS Super Admin',
              role: 'Platform Owner',
              permissions: ['SUPER_ADMIN'],
              mustChangePassword: true,
              passwordHash: hashPassword(adminPassword),
              twoFactorEnabled: false,
              lastLoginAt: null,
              createdAt: now,
              loginHistory: [],
            },
          ]
        : [],
    sessions: [],
    passwordResetTokens: [],
    clientRecords: [
      {
        id: 'cli-rcc',
        name: 'Rivers Chamber of Commerce',
        contactName: 'Chidi Okonkwo',
        email: 'events@riverschamber.ng',
        phone: '+234 803 412 8890',
        notes: 'Internal client record only. Flagship annual business summit.',
        createdAt: '2026-08-14T10:00:00.000Z',
      },
      {
        id: 'cli-ksm',
        name: 'Kingdom Sound Ministries',
        contactName: 'Pastor Emmanuel Pepple',
        email: 'logistics@kingdomsound.org.ng',
        phone: '+234 809 221 5401',
        notes: 'Free-entry stadium crowd access control engagement.',
        createdAt: '2026-09-03T11:30:00.000Z',
      },
      {
        id: 'cli-sstc',
        name: 'South-South Tech Collective',
        contactName: 'Iniobong Ekpo',
        email: 'team@sstc.ng',
        phone: '+234 812 773 1940',
        notes: 'Developer and founder conference partner.',
        createdAt: '2026-10-19T14:00:00.000Z',
      },
      {
        id: 'cli-gcl',
        name: 'Garden City Live Ltd',
        contactName: 'Boma Tamuno-George',
        email: 'bookings@gardencitylive.ng',
        phone: '+234 805 619 3302',
        notes: 'Outdoor festival and live concert client.',
        createdAt: '2026-12-04T09:15:00.000Z',
      },
    ],
    events: [
      {
        id: 'phbs-2027',
        eventCode: 'EVT-2027-001',
        clientId: 'cli-rcc',
        name: 'Port Harcourt Business Summit',
        description: 'Annual executive conference convening 3,000 founders, investors, and policy leaders across the Niger Delta.',
        category: 'Business',
        poster: '/events/business-summit.png',
        eventType: 'Physical',
        visibility: 'Public',
        featuredOnHomepage: true,
        hiddenFromPublic: false,
        venue: 'Hotel Presidential',
        address: 'Aba Road, GRA Phase II',
        city: 'Port Harcourt',
        state: 'Rivers State',
        country: 'Nigeria',
        capacity: 3000,
        startAt: '2027-02-18T09:00:00.000Z',
        endAt: '2027-02-18T17:30:00.000Z',
        salesOpenAt: '2026-11-01T00:00:00.000Z',
        salesCloseAt: '2027-02-18T12:00:00.000Z',
        timezone: 'Africa/Lagos',
        status: 'On Sale',
        operationsContactName: 'Amaka Obi',
        operationsContactEmail: 'amaka.phbs@pass.ng',
        operationsContactPhone: '+234 803 100 1002',
        createdAt: '2026-10-30T10:00:00.000Z',
        updatedAt: now,
      },
      {
        id: 'ommw-2027',
        eventCode: 'EVT-2027-002',
        clientId: 'cli-ksm',
        name: 'One Million Man Worship',
        description: 'Stadium-scale worship gathering using PASS digital QR access passes for orderly gate admission.',
        category: 'Faith',
        poster: '/events/worship.png',
        eventType: 'Physical',
        visibility: 'Public',
        featuredOnHomepage: true,
        hiddenFromPublic: false,
        venue: 'Adokiye Amiesimaka Stadium',
        address: 'Igwuruta-Ali',
        city: 'Port Harcourt',
        state: 'Rivers State',
        country: 'Nigeria',
        capacity: 10000,
        startAt: '2027-02-28T16:00:00.000Z',
        endAt: '2027-02-28T23:00:00.000Z',
        salesOpenAt: '2026-12-01T00:00:00.000Z',
        salesCloseAt: '2027-02-28T18:00:00.000Z',
        timezone: 'Africa/Lagos',
        status: 'Published',
        operationsContactName: 'Tobi Alabi',
        operationsContactEmail: 'tobi.ommw@pass.ng',
        operationsContactPhone: '+234 803 100 1003',
        createdAt: '2026-11-15T12:00:00.000Z',
        updatedAt: now,
      },
      {
        id: 'rtic-2027',
        eventCode: 'EVT-2027-003',
        clientId: 'cli-sstc',
        name: 'Rivers Tech & Innovation Conference',
        description: 'Two-track software, AI, and fintech summit featuring technical workshops, startup pitch stage, and expo booths.',
        category: 'Technology',
        poster: '/events/tech-conference.png',
        eventType: 'Hybrid',
        visibility: 'Public',
        featuredOnHomepage: true,
        hiddenFromPublic: false,
        venue: 'Obi Wali Cultural Centre',
        address: 'New GRA',
        city: 'Port Harcourt',
        state: 'Rivers State',
        country: 'Nigeria',
        capacity: 1800,
        startAt: '2027-03-14T09:30:00.000Z',
        endAt: '2027-03-14T18:00:00.000Z',
        salesOpenAt: '2026-11-15T00:00:00.000Z',
        salesCloseAt: '2027-03-14T10:00:00.000Z',
        timezone: 'Africa/Lagos',
        status: 'Live',
        operationsContactName: 'Ruth Ekpo',
        operationsContactEmail: 'ruth.rtic@pass.ng',
        operationsContactPhone: '+234 803 100 1004',
        createdAt: '2026-11-10T09:00:00.000Z',
        updatedAt: now,
      },
      {
        id: 'ndmf-2027',
        eventCode: 'EVT-2027-004',
        clientId: 'cli-gcl',
        name: 'Niger Delta Music Festival',
        description: 'Open-air live music celebration showcasing Niger Delta headliners, food village, and VIP lounge decks.',
        category: 'Music',
        poster: '/events/music-festival.png',
        eventType: 'Physical',
        visibility: 'Public',
        featuredOnHomepage: false,
        hiddenFromPublic: false,
        venue: 'Port Harcourt Pleasure Park',
        address: 'Aba Road',
        city: 'Port Harcourt',
        state: 'Rivers State',
        country: 'Nigeria',
        capacity: 5000,
        startAt: '2027-03-22T15:00:00.000Z',
        endAt: '2027-03-22T23:30:00.000Z',
        salesOpenAt: '2026-12-05T00:00:00.000Z',
        salesCloseAt: '2027-03-22T17:00:00.000Z',
        timezone: 'Africa/Lagos',
        status: 'On Sale',
        operationsContactName: 'Chinedu Eze',
        operationsContactEmail: 'chinedu.ndmf@pass.ng',
        operationsContactPhone: '+234 803 100 1005',
        createdAt: '2026-12-04T15:00:00.000Z',
        updatedAt: now,
      },
      {
        id: 'gcjn-2026',
        eventCode: 'EVT-2026-018',
        clientId: 'cli-gcl',
        name: 'Garden City Jazz Night',
        description: 'Intimate acoustic jazz showcase featuring live ensembles and curated dinner tables.',
        category: 'Music',
        poster: '/events/music-festival.png',
        eventType: 'Physical',
        visibility: 'Public',
        featuredOnHomepage: false,
        hiddenFromPublic: false,
        venue: 'Aztech Arcum',
        address: 'Stadium Road',
        city: 'Port Harcourt',
        state: 'Rivers State',
        country: 'Nigeria',
        capacity: 900,
        startAt: '2026-12-12T19:00:00.000Z',
        endAt: '2026-12-12T23:00:00.000Z',
        salesOpenAt: '2026-11-01T00:00:00.000Z',
        salesCloseAt: '2026-12-12T19:00:00.000Z',
        timezone: 'Africa/Lagos',
        status: 'Completed',
        operationsContactName: 'Amaka Obi',
        operationsContactEmail: 'amaka.gcjn@pass.ng',
        operationsContactPhone: '+234 803 100 1002',
        createdAt: '2026-10-20T09:00:00.000Z',
        updatedAt: now,
      },
    ],
    eventAccounts: [
      {
        id: 'acc-phbs',
        accountCode: 'ACC-EVT-2027-001',
        eventId: 'phbs-2027',
        loginIdentifier: 'phbs-evt2027001@ops.pass.ng',
        designatedContactName: 'Amaka Obi',
        designatedContactEmail: 'amaka.phbs@pass.ng',
        designatedContactPhone: '+234 803 100 1002',
        status: 'Active',
        passwordHash: hashPassword('EventOps@2027!'),
        failedLoginAttempts: 0,
        lastLoginAt: '2026-12-23T11:20:00.000Z',
        createdAt: '2026-10-30T10:00:00.000Z',
        activatedAt: '2026-10-30T14:10:00.000Z',
        loginHistory: [
          { at: '2026-12-23T11:20:00.000Z', ip: '102.89.44.18', userAgent: 'Chrome / macOS', outcome: 'Success' },
        ],
      },
      {
        id: 'acc-ommw',
        accountCode: 'ACC-EVT-2027-002',
        eventId: 'ommw-2027',
        loginIdentifier: 'ommw-evt2027002@ops.pass.ng',
        designatedContactName: 'Tobi Alabi',
        designatedContactEmail: 'tobi.ommw@pass.ng',
        designatedContactPhone: '+234 803 100 1003',
        status: 'Active',
        passwordHash: hashPassword('EventOps@2027!'),
        failedLoginAttempts: 1,
        lastLoginAt: '2026-12-23T09:40:00.000Z',
        createdAt: '2026-11-15T12:00:00.000Z',
        activatedAt: '2026-11-15T16:00:00.000Z',
        loginHistory: [
          { at: '2026-12-23T09:40:00.000Z', ip: '102.89.44.21', userAgent: 'Safari / iPhone', outcome: 'Success' },
          { at: '2026-12-22T20:15:00.000Z', ip: '102.89.44.21', userAgent: 'Safari / iPhone', outcome: 'Failed' },
        ],
      },
      {
        id: 'acc-rtic',
        accountCode: 'ACC-EVT-2027-003',
        eventId: 'rtic-2027',
        loginIdentifier: 'rtic-evt2027003@ops.pass.ng',
        designatedContactName: 'Ruth Ekpo',
        designatedContactEmail: 'ruth.rtic@pass.ng',
        designatedContactPhone: '+234 803 100 1004',
        status: 'Active',
        passwordHash: hashPassword('EventOps@2027!'),
        failedLoginAttempts: 0,
        lastLoginAt: '2026-12-23T13:12:00.000Z',
        createdAt: '2026-11-10T09:00:00.000Z',
        activatedAt: '2026-11-11T08:05:00.000Z',
        loginHistory: [
          { at: '2026-12-23T13:12:00.000Z', ip: '102.89.44.33', userAgent: 'Chrome / macOS', outcome: 'Success' },
        ],
      },
      {
        id: 'acc-ndmf',
        accountCode: 'ACC-EVT-2027-004',
        eventId: 'ndmf-2027',
        loginIdentifier: 'ndmf-evt2027004@ops.pass.ng',
        designatedContactName: 'Chinedu Eze',
        designatedContactEmail: 'chinedu.ndmf@pass.ng',
        designatedContactPhone: '+234 803 100 1005',
        status: 'Invitation Pending',
        passwordHash: null,
        failedLoginAttempts: 0,
        lastLoginAt: null,
        createdAt: '2026-12-04T15:00:00.000Z',
        activatedAt: null,
        loginHistory: [],
      },
      {
        id: 'acc-gcjn',
        accountCode: 'ACC-EVT-2026-018',
        eventId: 'gcjn-2026',
        loginIdentifier: 'gcjn-evt2026018@ops.pass.ng',
        designatedContactName: 'Amaka Obi',
        designatedContactEmail: 'amaka.gcjn@pass.ng',
        designatedContactPhone: '+234 803 100 1002',
        status: 'Disabled',
        passwordHash: null,
        failedLoginAttempts: 0,
        lastLoginAt: '2026-12-13T00:40:00.000Z',
        createdAt: '2026-10-20T09:00:00.000Z',
        activatedAt: '2026-10-20T12:00:00.000Z',
        loginHistory: [],
      },
    ],
    eventWorkspaces: [
      {
        id: 'ws-phbs',
        eventId: 'phbs-2027',
        accountId: 'acc-phbs',
        status: 'Active',
        ticketingProgressPct: 100,
        setupChecklist: [
          { id: 's1', label: 'Ticket tiers configured', done: true },
          { id: 's2', label: 'Paystack routing verified', done: true },
          { id: 's3', label: 'Gate terminals assigned', done: true },
          { id: 's4', label: 'Event published publicly', done: true },
        ],
        lastActivityAt: '2026-12-23T14:12:00.000Z',
        createdAt: '2026-10-30T10:00:00.000Z',
      },
      {
        id: 'ws-ommw',
        eventId: 'ommw-2027',
        accountId: 'acc-ommw',
        status: 'Setup',
        ticketingProgressPct: 75,
        setupChecklist: [
          { id: 's1', label: 'Free pass tiers configured', done: true },
          { id: 's2', label: 'Stadium permit verified', done: true },
          { id: 's3', label: 'Offline gate manifest staged', done: true },
          { id: 's4', label: 'Remaining gate terminals assigned', done: false },
        ],
        lastActivityAt: '2026-12-23T11:20:00.000Z',
        createdAt: '2026-11-15T12:00:00.000Z',
      },
      {
        id: 'ws-rtic',
        eventId: 'rtic-2027',
        accountId: 'acc-rtic',
        status: 'Live',
        ticketingProgressPct: 100,
        setupChecklist: [
          { id: 's1', label: 'Early Bird & VIP tiers configured', done: true },
          { id: 's2', label: 'Live check-in scanners online', done: true },
          { id: 's3', label: 'Event live on PASS Tickets', done: true },
        ],
        lastActivityAt: '2026-12-23T13:48:00.000Z',
        createdAt: '2026-11-10T09:00:00.000Z',
      },
      {
        id: 'ws-ndmf',
        eventId: 'ndmf-2027',
        accountId: 'acc-ndmf',
        status: 'Setup',
        ticketingProgressPct: 50,
        setupChecklist: [
          { id: 's1', label: 'Ticket tiers drafted', done: true },
          { id: 's2', label: 'Event account activated', done: false },
          { id: 's3', label: 'Gate plan mapped', done: false },
        ],
        lastActivityAt: '2026-12-23T09:47:00.000Z',
        createdAt: '2026-12-04T15:00:00.000Z',
      },
      {
        id: 'ws-gcjn',
        eventId: 'gcjn-2026',
        accountId: 'acc-gcjn',
        status: 'Archived',
        ticketingProgressPct: 100,
        setupChecklist: [{ id: 's1', label: 'Post-event settlement completed', done: true }],
        lastActivityAt: '2026-12-16T15:20:00.000Z',
        createdAt: '2026-10-20T09:00:00.000Z',
      },
    ],
    eventInvitations: [],
    eventMonitoringTokens: [],
    ticketTypes: [
      { id: 'tt-1', eventId: 'phbs-2027', name: 'Regular', priceNgn: 15000, capacity: 1800, sold: 1480, salesOpenAt: '2026-11-01', salesCloseAt: '2027-02-18' },
      { id: 'tt-2', eventId: 'phbs-2027', name: 'VIP', priceNgn: 45000, capacity: 900, sold: 760, salesOpenAt: '2026-11-01', salesCloseAt: '2027-02-18' },
      { id: 'tt-3', eventId: 'phbs-2027', name: 'Executive Table', priceNgn: 180000, capacity: 300, sold: 210, salesOpenAt: '2026-11-01', salesCloseAt: '2027-02-15' },
      { id: 'tt-4', eventId: 'ommw-2027', name: 'General Free Pass', priceNgn: 0, capacity: 8500, sold: 3650, salesOpenAt: '2026-12-01', salesCloseAt: '2027-02-28' },
      { id: 'tt-5', eventId: 'ommw-2027', name: 'Choir & Ushers', priceNgn: 0, capacity: 1500, sold: 550, salesOpenAt: '2026-12-01', salesCloseAt: '2027-02-27' },
      { id: 'tt-6', eventId: 'rtic-2027', name: 'Early Bird', priceNgn: 12500, capacity: 400, sold: 400, salesOpenAt: '2026-11-15', salesCloseAt: '2026-12-15' },
      { id: 'tt-7', eventId: 'rtic-2027', name: 'Regular', priceNgn: 25000, capacity: 1100, sold: 660, salesOpenAt: '2026-12-16', salesCloseAt: '2027-03-14' },
      { id: 'tt-8', eventId: 'rtic-2027', name: 'VIP Table', priceNgn: 50000, capacity: 300, sold: 120, salesOpenAt: '2026-12-01', salesCloseAt: '2027-03-12' },
      { id: 'tt-9', eventId: 'ndmf-2027', name: 'Regular', priceNgn: 15000, capacity: 3200, sold: 2100, salesOpenAt: '2026-12-05', salesCloseAt: '2027-03-22' },
      { id: 'tt-10', eventId: 'ndmf-2027', name: 'VIP', priceNgn: 30000, capacity: 1400, sold: 820, salesOpenAt: '2026-12-05', salesCloseAt: '2027-03-22' },
      { id: 'tt-11', eventId: 'ndmf-2027', name: 'VIP Cabana Table', priceNgn: 120000, capacity: 400, sold: 180, salesOpenAt: '2026-12-05', salesCloseAt: '2027-03-20' },
      { id: 'tt-12', eventId: 'gcjn-2026', name: 'Regular', priceNgn: 10000, capacity: 600, sold: 580, salesOpenAt: '2026-11-01', salesCloseAt: '2026-12-12' },
      { id: 'tt-13', eventId: 'gcjn-2026', name: 'VIP', priceNgn: 25000, capacity: 300, sold: 270, salesOpenAt: '2026-11-01', salesCloseAt: '2026-12-12' },
    ],
    orders: [
      { id: 'ord-1', reference: 'PSS-7Q4K-20931', eventId: 'phbs-2027', customerName: 'Chiamaka Okafor', customerEmail: 'chiamaka.o@gmail.com', quantity: 1, ticketTypeName: 'VIP', subtotalNgn: 42500, serviceFeeNgn: 1800, gatewayFeeNgn: 700, totalNgn: 45000, status: 'Successful', createdAt: '2026-12-23T14:12:00.000Z' },
      { id: 'ord-2', reference: 'PSS-7Q4J-20930', eventId: 'ndmf-2027', customerName: 'Tamuno Briggs', customerEmail: 'tbriggs@yahoo.com', quantity: 2, ticketTypeName: 'Regular', subtotalNgn: 28500, serviceFeeNgn: 1000, gatewayFeeNgn: 500, totalNgn: 30000, status: 'Pending', createdAt: '2026-12-23T14:05:00.000Z' },
      { id: 'ord-3', reference: 'PSS-7Q4H-20929', eventId: 'rtic-2027', customerName: 'Emeka Nwosu', customerEmail: 'emeka.nwosu@outlook.com', quantity: 1, ticketTypeName: 'Regular', subtotalNgn: 23500, serviceFeeNgn: 1050, gatewayFeeNgn: 450, totalNgn: 25000, status: 'Successful', createdAt: '2026-12-23T13:48:00.000Z' },
      { id: 'ord-4', reference: 'PSS-7Q4D-20926', eventId: 'phbs-2027', customerName: 'Kelechi Amadi', customerEmail: 'k.amadi@proton.me', quantity: 2, ticketTypeName: 'VIP', subtotalNgn: 85000, serviceFeeNgn: 3600, gatewayFeeNgn: 1400, totalNgn: 90000, status: 'Refunded', createdAt: '2026-12-23T12:40:00.000Z' },
      { id: 'ord-5', reference: 'PSS-7Q47-20920', eventId: 'ndmf-2027', customerName: 'Tonye Harry', customerEmail: 'tonye.harry@outlook.com', quantity: 1, ticketTypeName: 'VIP Cabana Table', subtotalNgn: 113000, serviceFeeNgn: 5000, gatewayFeeNgn: 2000, totalNgn: 120000, status: 'Successful', createdAt: '2026-12-23T09:47:00.000Z' },
      { id: 'ord-6', reference: 'PSS-7Q4F-20927', eventId: 'ndmf-2027', customerName: 'Adaeze Eze', customerEmail: 'adaeze.eze@gmail.com', quantity: 2, ticketTypeName: 'VIP', subtotalNgn: 57000, serviceFeeNgn: 2100, gatewayFeeNgn: 900, totalNgn: 60000, status: 'Failed', createdAt: '2026-12-23T13:02:00.000Z' },
    ],
    payments: [
      { id: 'pay-1', transactionRef: 'TXN-88412', orderRef: 'PSS-7Q4K-20931', eventId: 'phbs-2027', customerName: 'Chiamaka Okafor', amountNgn: 45000, provider: 'Paystack', method: 'Card', status: 'Successful', providerRef: 'PSK-90248112-AB', webhookStatus: 'Verified', idempotencyKey: 'idem-20931', createdAt: '2026-12-23T14:12:04.000Z' },
      { id: 'pay-2', transactionRef: 'TXN-88411', orderRef: 'PSS-7Q4J-20930', eventId: 'ndmf-2027', customerName: 'Tamuno Briggs', amountNgn: 30000, provider: 'Paystack', method: 'Bank Transfer', status: 'Pending', providerRef: 'PSK-90248109-BT', webhookStatus: 'Pending', idempotencyKey: 'idem-20930', createdAt: '2026-12-23T14:05:13.000Z' },
      { id: 'pay-3', transactionRef: 'TXN-88410', orderRef: 'PSS-7Q4H-20929', eventId: 'rtic-2027', customerName: 'Emeka Nwosu', amountNgn: 25000, provider: 'Paystack', method: 'Card', status: 'Successful', providerRef: 'PSK-90248088-CD', webhookStatus: 'Verified', idempotencyKey: 'idem-20929', createdAt: '2026-12-23T13:48:12.000Z' },
      { id: 'pay-4', transactionRef: 'TXN-88408', orderRef: 'PSS-7Q4F-20927', eventId: 'ndmf-2027', customerName: 'Adaeze Eze', amountNgn: 60000, provider: 'Paystack', method: 'USSD', status: 'Failed', providerRef: 'PSK-90247991-US', webhookStatus: 'Failed', idempotencyKey: 'idem-20927', createdAt: '2026-12-23T13:02:44.000Z' },
      { id: 'pay-5', transactionRef: 'TXN-88407', orderRef: 'PSS-7Q4D-20926', eventId: 'phbs-2027', customerName: 'Kelechi Amadi', amountNgn: 90000, provider: 'Paystack', method: 'Card', status: 'Refunded', providerRef: 'PSK-90247820-RF', webhookStatus: 'Verified', idempotencyKey: 'idem-20926', createdAt: '2026-12-23T12:40:00.000Z' },
      { id: 'pay-6', transactionRef: 'TXN-88405', orderRef: 'PSS-7Q47-20920', eventId: 'ndmf-2027', customerName: 'Tonye Harry', amountNgn: 120000, provider: 'Paystack', method: 'Bank Transfer', status: 'Successful', providerRef: 'PSK-90247510-BT', webhookStatus: 'Verified', idempotencyKey: 'idem-20920', createdAt: '2026-12-23T09:47:01.000Z' },
    ],
    refunds: [
      { id: 'rfd-1', reference: 'RFD-2026-304', orderRef: 'PSS-7Q4D-20926', eventId: 'phbs-2027', customerName: 'Kelechi Amadi', amountNgn: 90000, reason: 'Duplicate checkout by buyer', status: 'Processed', createdAt: '2026-12-23T12:40:00.000Z' },
      { id: 'rfd-2', reference: 'RFD-2026-306', orderRef: 'PSS-7Q4H-20929', eventId: 'rtic-2027', customerName: 'Emeka Nwosu', amountNgn: 25000, reason: 'Requested tier swap refund', status: 'Pending Review', createdAt: '2026-12-23T14:00:00.000Z' },
    ],
    attendees: [
      { id: 'att-1', eventId: 'phbs-2027', name: 'Chiamaka Okafor', email: 'chiamaka.o@gmail.com', phone: '+234 803 511 0294', ticketCode: 'TKT-PHBS-01041', ticketType: 'VIP', checkedIn: false, checkedInAt: null, gateName: null },
      { id: 'att-2', eventId: 'rtic-2027', name: 'Emeka Nwosu', email: 'emeka.nwosu@outlook.com', phone: '+234 812 990 4512', ticketCode: 'TKT-RTIC-00419', ticketType: 'Regular', checkedIn: true, checkedInAt: '2026-12-23T09:41:00.000Z', gateName: 'Main Cultural Hall' },
      { id: 'att-3', eventId: 'ommw-2027', name: 'Ibiere Dappa', email: 'ibiere.d@gmail.com', phone: '+234 805 219 3001', ticketCode: 'TKT-OMMW-04198', ticketType: 'General Free Pass', checkedIn: false, checkedInAt: null, gateName: null },
      { id: 'att-4', eventId: 'ndmf-2027', name: 'Tonye Harry', email: 'tonye.harry@outlook.com', phone: '+234 805 901 3344', ticketCode: 'TKT-NDMF-02890', ticketType: 'VIP Cabana Table', checkedIn: false, checkedInAt: null, gateName: null },
      { id: 'att-5', eventId: 'gcjn-2026', name: 'Funmilayo Adebayo', email: 'funmi.adebayo@gmail.com', phone: '+234 809 412 6610', ticketCode: 'TKT-GCJN-00102', ticketType: 'VIP', checkedIn: true, checkedInAt: '2026-12-12T19:18:00.000Z', gateName: 'Main Hall Entrance' },
    ],
    settlements: [
      {
        id: 'stl-1',
        reference: 'STL-2026-094',
        eventId: 'ndmf-2027',
        grossSalesNgn: 77700000,
        serviceFeeNgn: 3885000,
        gatewayFeeNgn: 1165500,
        refundsNgn: 0,
        netPayableNgn: 72649500,
        status: 'On Hold',
        externalPaymentRef: null,
        proofOfPaymentFile: null,
        periodLabel: '05 Dec – 22 Dec 2026',
        updatedAt: '2026-12-23T08:30:00.000Z',
        history: [{ at: '2026-12-23T08:30:00.000Z', actor: 'PASS Command Risk', note: 'Placed on hold pending Paystack batch #PS-2291 check.' }],
      },
      {
        id: 'stl-2',
        reference: 'STL-2026-093',
        eventId: 'phbs-2027',
        grossSalesNgn: 94200000,
        serviceFeeNgn: 4710000,
        gatewayFeeNgn: 1413000,
        refundsNgn: 90000,
        netPayableNgn: 87987000,
        status: 'Review',
        externalPaymentRef: null,
        proofOfPaymentFile: null,
        periodLabel: '01 Dec – 22 Dec 2026',
        updatedAt: '2026-12-23T07:00:00.000Z',
        history: [{ at: '2026-12-23T07:00:00.000Z', actor: 'Settlement Scheduler', note: 'Prepared for Super Admin review.' }],
      },
      {
        id: 'stl-3',
        reference: 'STL-2026-091',
        eventId: 'gcjn-2026',
        grossSalesNgn: 12550000,
        serviceFeeNgn: 627500,
        gatewayFeeNgn: 188250,
        refundsNgn: 0,
        netPayableNgn: 11734250,
        status: 'Paid',
        externalPaymentRef: 'PSK-TRF-998120',
        proofOfPaymentFile: 'gcjn-settlement-receipt.pdf',
        periodLabel: '01 Nov – 14 Dec 2026',
        updatedAt: '2026-12-16T15:20:00.000Z',
        history: [
          { at: '2026-12-16T10:15:00.000Z', actor: 'Daniel Onwuegbule', note: 'Approved final event settlement.' },
          { at: '2026-12-16T15:20:00.000Z', actor: 'Daniel Onwuegbule', note: 'Marked Paid (PSK-TRF-998120).' },
        ],
      },
    ],
    enquiries: [
      {
        id: 'enq-1',
        reference: 'ENQ-2026-041',
        clientName: 'Okiemute Oghuvwu',
        organisation: 'Delta Live Events',
        email: 'ops@deltalive.ng',
        phone: '+234 816 904 2218',
        proposedEvent: 'Bonny Island Beach Party',
        eventDate: '2027-04-25',
        eventLocation: 'Finima Beach, Bonny Island, Rivers State',
        estimatedAttendance: 2500,
        category: 'Music',
        requirements: 'Managed ticketing + offline QR gate scanning due to coastal LTE congestion.',
        internalNotes: ['Marine safety permit verified. Ready to convert into an Event + Event Account.'],
        status: 'Proposal Sent',
        convertedEventId: null,
        createdAt: '2026-12-23T09:10:00.000Z',
        history: [
          { at: '2026-12-23T09:10:00.000Z', actor: 'Enquiry Form', note: 'Enquiry received.' },
          { at: '2026-12-23T11:45:00.000Z', actor: 'Daniel Onwuegbule', note: 'Proposal sent with 5% service fee schedule.' },
        ],
      },
      {
        id: 'enq-2',
        reference: 'ENQ-2026-042',
        clientName: 'Chukwuma Nwachukwu',
        organisation: 'Imo Praise Network',
        email: 'admin@imopraise.org',
        phone: '+234 803 789 0041',
        proposedEvent: 'Owerri Gospel Praise Night',
        eventDate: '2027-05-08',
        eventLocation: 'Dan Anyiam Stadium, Owerri',
        estimatedAttendance: 6000,
        category: 'Faith',
        requirements: 'Free registration passes + 8 gate scanners.',
        internalNotes: [],
        status: 'New',
        convertedEventId: null,
        createdAt: '2026-12-23T13:50:00.000Z',
        history: [{ at: '2026-12-23T13:50:00.000Z', actor: 'Enquiry Form', note: 'New enquiry submitted.' }],
      },
    ],
    publicPlatform: {
      featuredEventIds: ['phbs-2027', 'ommw-2027', 'rtic-2027'],
      announcementText: 'December Festivities: Verified tickets for Port Harcourt’s flagship events are live on PASS.',
      announcementActive: true,
      banners: [
        { id: 'bn-1', title: 'One Platform. Every Entry.', subtitle: 'Discover verified concerts, summits, and gatherings across Nigeria.', active: true, ctaLabel: 'Browse Events' },
      ],
      categories: ['Business', 'Music', 'Technology', 'Faith', 'Sports', 'Arts & Culture'],
      homepageSections: [
        { id: 'sec-hero', label: 'Hero Promotional Banner', enabled: true },
        { id: 'sec-featured', label: 'Featured Events Grid', enabled: true },
        { id: 'sec-cats', label: 'Browse by Category', enabled: true },
        { id: 'sec-upcoming', label: 'Upcoming This Month', enabled: true },
      ],
    },
    notifications: [
      { id: 'n-1', title: 'Settlement Review Needed', body: 'STL-2026-093 for Port Harcourt Business Summit awaits Super Admin approval.', read: false, createdAt: '2026-12-23T14:00:00.000Z', href: '/superadmin/finance' },
      { id: 'n-2', title: 'Event Account Pending Activation', body: 'Niger Delta Music Festival account invitation is still pending.', read: false, createdAt: '2026-12-23T11:30:00.000Z', href: '/superadmin/event-accounts' },
      { id: 'n-3', title: 'New Client Enquiry', body: 'Owerri Gospel Praise Night (6,000 expected attendees) submitted.', read: false, createdAt: '2026-12-23T13:50:00.000Z', href: '/superadmin/enquiries' },
    ],
    auditLogs: [
      {
        id: 'aud-1',
        reference: 'AUD-2026-0104',
        actor: 'Daniel Onwuegbule',
        actorType: 'SUPER_ADMIN',
        action: 'Created event and auto-provisioned Event Account',
        resource: 'EVT-2027-004 (Niger Delta Music Festival)',
        eventId: 'ndmf-2027',
        afterValue: 'Account: ACC-EVT-2027-004 (Invitation Pending)',
        ip: '102.89.44.12',
        userAgent: 'Chrome / Windows 11',
        outcome: 'Success',
        timestamp: '2026-12-04T15:00:00.000Z',
      },
      {
        id: 'aud-2',
        reference: 'AUD-2026-0103',
        actor: 'Daniel Onwuegbule',
        actorType: 'SUPER_ADMIN',
        action: 'Placed settlement STL-2026-094 on hold',
        resource: 'STL-2026-094',
        eventId: 'ndmf-2027',
        beforeValue: 'Review',
        afterValue: 'On Hold',
        ip: '102.89.44.12',
        userAgent: 'Chrome / Windows 11',
        outcome: 'Success',
        timestamp: '2026-12-23T08:30:00.000Z',
      },
      {
        id: 'aud-3',
        reference: 'AUD-2026-0102',
        actor: 'ommw-evt2027002@ops.pass.ng',
        actorType: 'EVENT_ACCOUNT',
        action: 'Failed login attempt (wrong password)',
        resource: 'ACC-EVT-2027-002',
        eventId: 'ommw-2027',
        ip: '102.89.44.21',
        userAgent: 'Safari / iPhone',
        outcome: 'Failed',
        timestamp: '2026-12-22T20:15:00.000Z',
      },
    ],
    platformSettings: {
      general: {
        platformName: 'PASS',
        supportEmail: 'command@pass.ng',
        supportPhone: '+234 800 727 7640',
        currency: 'NGN',
        timezone: 'Africa/Lagos',
      },
      businessRules: {
        serviceFeePct: 5.0,
        flatTicketingFeeNgn: 100,
        refundPolicySummary: 'Refunds are event-specific and processed strictly via approved adjustment entries.',
        settlementWindowDays: 2,
        termsSummary: 'PASS operates as Event Ticketing & Access Infrastructure on behalf of contracted event clients.',
      },
      notifications: {
        emailTemplateWelcome: 'Your PASS Operations workspace for {{eventName}} is ready. Activate using your single-use link.',
        smsTemplateTicket: 'PASS Entry Confirmed: {{eventName}}. Ref: {{ticketCode}}',
        notifyOnNewEnquiry: true,
        notifyOnPaymentFailure: true,
        notifyOnSettlementReview: true,
        notifyOnSecurityAlert: true,
      },
      integrations: {
        paystackMode: 'Test',
        paystackPublicKeyPreview: 'pk_test_••••••••••••48f2',
        flutterwaveReady: true,
        emailProvider: 'Resend / SMTP (Dev preview mode)',
        smsProvider: 'Termii (Standby)',
        mapsProvider: 'Google Maps Places',
        analyticsProvider: 'Vercel Analytics',
      },
      security: {
        minPasswordLength: 10,
        sessionExpiryHours: 12,
        rememberMeDays: 14,
        requireTwoFactorForSuperAdmin: false,
        maxFailedLoginsBeforeLock: 5,
      },
    },
    systemHealth: [
      { id: 'sys-api', name: 'PASS Command API', status: 'Operational', latencyMs: 18, detail: 'Next.js Route Handlers responding', lastChecked: now },
      { id: 'sys-db', name: 'Database Store', status: 'Operational', latencyMs: 4, detail: 'Local dev JSON store (ready for PostgreSQL + Prisma)', lastChecked: now },
      { id: 'sys-paystack', name: 'Paystack Gateway', status: 'Operational', latencyMs: 142, detail: 'Webhook signature guard active (Test mode)', lastChecked: now },
      { id: 'sys-email', name: 'Email Delivery (Invitations)', status: 'Degraded', latencyMs: 0, detail: 'No SMTP provider configured — dev preview links enabled', lastChecked: now },
      { id: 'sys-sms', name: 'SMS Delivery', status: 'Degraded', latencyMs: 0, detail: 'Standby until Termii API credentials provided', lastChecked: now },
      { id: 'sys-storage', name: 'File Storage', status: 'Operational', latencyMs: 11, detail: 'Local poster & asset delivery healthy', lastChecked: now },
      { id: 'sys-jobs', name: 'Background Jobs (Queue)', status: 'Operational', latencyMs: 6, detail: 'Inline dev runner active (BullMQ/Redis ready)', lastChecked: now },
    ],
    gatewayLogs: [
      { id: 'gl-1', at: '2026-12-23T14:12:04.000Z', provider: 'Paystack', level: 'INFO', message: 'charge.success verified for PSK-90248112-AB (₦45,000)' },
      { id: 'gl-2', at: '2026-12-23T13:02:44.000Z', provider: 'Paystack', level: 'ERROR', message: 'USSD session expired for PSK-90247991-US (₦60,000)' },
      { id: 'gl-3', at: '2026-12-23T08:30:00.000Z', provider: 'Paystack', level: 'WARN', message: 'Batch #PS-2291 variance flagged during reconciliation (₦48,500)' },
    ],
  }
}

function ensureSuperAdminFromEnv(db: PassCommandDatabase): boolean {
  const envEmail = (process.env.PASS_SUPER_ADMIN_EMAIL ?? '').trim().toLowerCase()
  const envPassword = process.env.PASS_SUPER_ADMIN_PASSWORD ?? ''
  if (!envEmail || !envPassword) return false

  if (!Array.isArray(db.superAdminUsers)) db.superAdminUsers = []
  const existing = db.superAdminUsers.find((u) => u.email.toLowerCase() === envEmail)
  if (!existing) {
    db.superAdminUsers.push({
      id: 'sa-owner-1',
      username: 'superadmin',
      email: envEmail,
      fullName: 'PASS Super Admin',
      role: 'Platform Owner',
      permissions: ['SUPER_ADMIN'],
      mustChangePassword: true,
      passwordHash: hashPassword(envPassword),
      sessionVersion: 1,
      active: true,
      twoFactorEnabled: false,
      lastLoginAt: null,
      createdAt: new Date().toISOString(),
      loginHistory: [],
    })
    return true
  }

  let changed = false
  if (!Array.isArray(existing.permissions)) {
    existing.permissions = ['SUPER_ADMIN']
    changed = true
  } else if (!existing.permissions.includes('SUPER_ADMIN')) {
    existing.permissions.push('SUPER_ADMIN')
    changed = true
  }
  if (existing.sessionVersion === undefined) {
    existing.sessionVersion = 1
    changed = true
  }
  if (existing.active === undefined) {
    existing.active = true
    changed = true
  }
  return changed
}

function ensureOrganisationsMigrated(db: PassCommandDatabase): boolean {
  let changed = ensureSuperAdminFromEnv(db)
  if (!Array.isArray(db.organisations)) {
    db.organisations = []
    changed = true
  }
  if (!Array.isArray(db.organisationAccounts)) {
    db.organisationAccounts = []
    changed = true
  }

  const existingUsernames = db.organisationAccounts.map((a) => a.username)

  // Ensure every existing ClientRecord has a matching Organisation + OrganisationAccount
  for (const client of db.clientRecords) {
    let org = db.organisations.find((o) => o.id === client.id || o.email.toLowerCase() === client.email.toLowerCase())
    if (!org) {
      const seq = db.organisations.length + 1
      const orgCode = generateOrganisationCode(seq)
      org = {
        id: client.id,
        orgCode,
        name: client.name,
        contactName: client.contactName,
        email: client.email,
        phone: client.phone,
        settings: {
          timezone: 'Africa/Lagos',
          currency: 'NGN',
          defaultServiceFeePct: db.platformSettings?.businessRules?.serviceFeePct ?? 5.0,
          notifyOnOrder: true,
          notifyOnDispute: true,
          notifyOnRefund: true,
          internalNotes: client.notes ?? '',
        },
        createdAt: client.createdAt,
        updatedAt: new Date().toISOString(),
      }
      db.organisations.push(org)
      changed = true
    }

    const existingAcc = db.organisationAccounts.find((a) => a.organisationId === org!.id)
    if (!existingAcc) {
      const username = generateOrganisationUsername(org.name, existingUsernames)
      existingUsernames.push(username)
      const acc: OrganisationAccount = {
        id: `orgacc-${org.id}`,
        accountCode: `ACC-${org.orgCode}`,
        organisationId: org.id,
        username,
        status: 'Active',
        passwordHash: hashPassword('EventOps@2027!'),
        failedLoginAttempts: 0,
        lastLoginAt: null,
        createdAt: org.createdAt,
        loginHistory: [],
      }
      db.organisationAccounts.push(acc)
      changed = true
    }
  }

  // Link every existing event to its organisationId, public slug, and publicationStatus
  for (const ev of db.events) {
    if (!ev.organisationId) {
      const matched = db.organisations.find((o) => o.id === ev.clientId)
      if (matched) {
        ev.organisationId = matched.id
        changed = true
      }
    }
    if (!ev.slug) {
      ev.slug = generateUniqueEventSlug(ev.name, db.events, ev.id)
      changed = true
    }
    if (!ev.publicationStatus) {
      ev.publicationStatus =
        ev.status === 'On Sale' || ev.status === 'Live'
          ? 'SALES_OPEN'
          : ev.status === 'Published'
            ? 'PUBLISHED'
            : ev.status === 'Cancelled'
              ? 'CANCELLED'
              : 'DRAFT'
      changed = true
    }
  }

  return changed
}

export function readDb(): PassCommandDatabase {
  const cached = getMemoryDb()
  try {
    if (existsSync(STORE_PATH)) {
      const parsed = JSON.parse(readFileSync(STORE_PATH, 'utf8')) as PassCommandDatabase
      if (ensureOrganisationsMigrated(parsed)) {
        safeWriteFile(parsed)
      } else {
        setMemoryDb(parsed)
      }
      return parsed
    }
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code ?? 'READ_ERROR'
    console.warn(`[PASS store] Failed reading store file (${code}); falling back to memory/seed.`)
  }

  if (cached) {
    if (ensureOrganisationsMigrated(cached)) {
      safeWriteFile(cached)
    }
    return cached
  }

  const initial = seedDatabase()
  ensureOrganisationsMigrated(initial)
  safeWriteFile(initial)
  return initial
}

export function writeDb(db: PassCommandDatabase): void {
  safeWriteFile(db)
}

let txQueue: Promise<unknown> = Promise.resolve()

/**
 * Serializes mutating database operations in-process to prevent race conditions
 * (atomic token consumption, overselling prevention, duplicate check-in prevention).
 * Maps directly to PostgreSQL `prisma.$transaction()` in production.
 */
export async function withDbTransaction<T>(
  fn: (db: PassCommandDatabase) => Promise<T> | T,
): Promise<T> {
  const run = async () => {
    const db = readDb()
    const result = await fn(db)
    writeDb(db)
    return result
  }
  const next = txQueue.then(run, run)
  txQueue = next.catch(() => {})
  return next
}

export function addAudit(
  db: PassCommandDatabase,
  entry: Omit<CommandAuditLog, 'id' | 'reference' | 'timestamp'>,
) {
  const num = 105 + db.auditLogs.length
  db.auditLogs.unshift({
    id: `aud-${randomUUID()}`,
    reference: `AUD-2026-${String(num).padStart(4, '0')}`,
    timestamp: new Date().toISOString(),
    ...entry,
  })
}
