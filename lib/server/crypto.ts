import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

/**
 * Hashes a password with Node's memory-hard scrypt KDF and a random 16-byte salt.
 * Stored format: `scrypt$<saltHex>$<hashHex>`
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex')
  return `scrypt$${salt}$${derived}`
}

/** Constant-time password verification against a stored scrypt hash. */
export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !password) return false
  const parts = storedHash.split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false
  const [, salt, hashHex] = parts
  const derived = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 })
  const expected = Buffer.from(hashHex, 'hex')
  if (derived.length !== expected.length) return false
  return timingSafeEqual(derived, expected)
}

/** Generates a cryptographically unpredictable URL-safe opaque token. */
export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url')
}

/** Hashes session/activation/reset/monitoring tokens before persisting. */
export function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex')
}

export function generateEventCode(sequence: number): string {
  const year = new Date().getFullYear()
  return `EVT-${year}-${String(sequence).padStart(3, '0')}`
}

export function generateOrganisationCode(sequence: number): string {
  const year = new Date().getFullYear()
  return `ORG-${year}-${String(sequence).padStart(3, '0')}`
}

/**
 * Generates an understandable, collision-checked uppercase organisation-based username
 * (e.g., `RIVERSCHAMBER`, `RIVERSCHAMBER-2`).
 */
export function generateOrganisationUsername(
  orgName: string,
  existingUsernames: string[] = [],
): string {
  const baseWords = orgName
    .toUpperCase()
    .replace(/\b(LTD|LIMITED|INC|PLC|NG|NIGERIA|THE|AND)\b/g, '')
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 16)

  const base = baseWords || 'ORG'
  const taken = new Set(existingUsernames.map((u) => u.toUpperCase()))
  if (!taken.has(base)) return base

  let suffix = 2
  while (taken.has(`${base}-${suffix}`)) {
    suffix++
  }
  return `${base}-${suffix}`
}

/**
 * Generates an understandable, collision-checked uppercase event-based username
 * (e.g., `TECHSUMMIT27`, `TECHSUMMIT27-2`).
 */
export function generateEventUsername(
  eventName: string,
  eventCode: string,
  existingUsernames: string[] = [],
): string {
  const yearMatch = eventName.match(/\b(20\d{2})\b/) ?? eventCode.match(/\b(20\d{2})\b/)
  const shortYear = yearMatch ? yearMatch[1].slice(-2) : String(new Date().getFullYear()).slice(-2)
  const baseWords = eventName
    .replace(/\b20\d{2}\b/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 14)

  const base = `${baseWords || 'EVENT'}${shortYear}`
  const taken = new Set(existingUsernames.map((u) => u.toUpperCase()))
  if (!taken.has(base)) return base

  let suffix = 2
  while (taken.has(`${base}-${suffix}`)) {
    suffix++
  }
  return `${base}-${suffix}`
}

export function generateLoginIdentifier(eventName: string, eventCode: string): string {
  return generateEventUsername(eventName, eventCode)
}

/**
 * Generates a cryptographically strong temporary password (min 14 chars, mixed classes)
 * for one-time display to the Super Admin when provisioning or regenerating an Event Account.
 * Never persisted in plaintext.
 */
export function generateTemporaryPassword(): string {
  const raw = randomBytes(10).toString('base64url').replace(/[^A-Za-z0-9]/g, 'x').slice(0, 10)
  const digits = String(10 + (randomBytes(1)[0] % 89))
  return `PASS-${raw}!${digits}`
}
