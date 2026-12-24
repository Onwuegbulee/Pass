import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomBytes, randomUUID, scryptSync } from 'node:crypto'

function loadEnvLocal() {
  const envPath = join(process.cwd(), '.env.local')
  if (!existsSync(envPath)) return
  const lines = readFileSync(envPath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '')
    if (!process.env[key]) {
      process.env[key] = val
    }
  }
}

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex')
  return `scrypt$${salt}$${derived}`
}

loadEnvLocal()

const email = (process.env.PASS_SUPER_ADMIN_EMAIL || '').trim().toLowerCase()
const password = process.env.PASS_SUPER_ADMIN_PASSWORD || ''
const resetFlag = process.argv.includes('--reset')

if (!email || !password) {
  console.error('Error: Set PASS_SUPER_ADMIN_EMAIL and PASS_SUPER_ADMIN_PASSWORD in .env.local or your environment.')
  process.exit(1)
}
if (password.length < 10) {
  console.error('Error: PASS_SUPER_ADMIN_PASSWORD must be at least 10 characters.')
  process.exit(1)
}

const dataDir = join(process.cwd(), '.data')
const storePath = join(dataDir, 'pass-command-store.json')

if (!existsSync(dataDir)) {
  mkdirSync(dataDir, { recursive: true })
}

if (!existsSync(storePath)) {
  console.error(
    'Note: .data/pass-command-store.json does not exist yet. Start the app once (or hit /api/auth/me) to initialize the schema, then re-run this script.',
  )
  process.exit(1)
}

const db = JSON.parse(readFileSync(storePath, 'utf8'))
if (!Array.isArray(db.superAdminUsers)) db.superAdminUsers = []

const existing = db.superAdminUsers.find((u) => u.email.toLowerCase() === email)
const nowIso = new Date().toISOString()

if (existing && !resetFlag) {
  // Idempotent: ensure SUPER_ADMIN permission exists without overwriting password or recreating the account.
  if (!Array.isArray(existing.permissions)) existing.permissions = ['SUPER_ADMIN']
  else if (!existing.permissions.includes('SUPER_ADMIN')) existing.permissions.push('SUPER_ADMIN')
  writeFileSync(storePath, JSON.stringify(db, null, 2), 'utf8')
  console.log(`Super Admin ${email} already exists — skipped recreation (use --reset to rotate password).`)
  process.exit(0)
}

if (existing && resetFlag) {
  existing.passwordHash = hashPassword(password)
  existing.mustChangePassword = true
  existing.permissions = ['SUPER_ADMIN']
  for (const s of db.sessions || []) {
    if (s.principalType === 'SUPER_ADMIN' && s.principalId === existing.id && !s.revokedAt) {
      s.revokedAt = nowIso
    }
  }
  db.auditLogs = db.auditLogs || []
  db.auditLogs.unshift({
    id: `aud-${randomUUID()}`,
    reference: `AUD-2026-${String(105 + db.auditLogs.length).padStart(4, '0')}`,
    actor: 'System Provisioning CLI',
    actorType: 'SYSTEM',
    action: 'Rotated Super Admin password via CLI (--reset) and revoked sessions',
    resource: email,
    ip: '127.0.0.1',
    userAgent: 'scripts/seed-superadmin.mjs',
    outcome: 'Success',
    timestamp: nowIso,
  })
  writeFileSync(storePath, JSON.stringify(db, null, 2), 'utf8')
  console.log(`Super Admin ${email} password reset. Forced password change on next login is ENABLED.`)
  process.exit(0)
}

db.superAdminUsers.push({
  id: 'sa-owner-1',
  username: 'superadmin',
  email,
  fullName: 'PASS Super Admin',
  role: 'Platform Owner',
  permissions: ['SUPER_ADMIN'],
  mustChangePassword: true,
  passwordHash: hashPassword(password),
  twoFactorEnabled: false,
  lastLoginAt: null,
  createdAt: nowIso,
  loginHistory: [],
})

db.auditLogs = db.auditLogs || []
db.auditLogs.unshift({
  id: `aud-${randomUUID()}`,
  reference: `AUD-2026-${String(105 + db.auditLogs.length).padStart(4, '0')}`,
  actor: 'System Provisioning CLI',
  actorType: 'SYSTEM',
  action: 'Provisioned initial Super Admin account (SUPER_ADMIN)',
  resource: email,
  ip: '127.0.0.1',
  userAgent: 'scripts/seed-superadmin.mjs',
  outcome: 'Success',
  timestamp: nowIso,
})

writeFileSync(storePath, JSON.stringify(db, null, 2), 'utf8')
console.log(`Provisioned Super Admin ${email} with SUPER_ADMIN permission and mustChangePassword=true.`)
