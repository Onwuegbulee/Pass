import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { env } from './env'

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex')
  return `scrypt$${salt}$${derived}`
}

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

export function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex')
}

export function generateTemporaryPassword(): string {
  const raw = randomBytes(10).toString('base64url').replace(/[^A-Za-z0-9]/g, 'x').slice(0, 10)
  const digits = String(10 + (randomBytes(1)[0] % 89))
  return `PASS-${raw}!${digits}`
}

export function generateOrganisationCode(sequence: number): string {
  return `ORG-${new Date().getFullYear()}-${String(sequence).padStart(3, '0')}`
}

export function generateEventCode(sequence: number): string {
  return `EVT-${new Date().getFullYear()}-${String(sequence).padStart(3, '0')}`
}

export function generateOrganisationUsername(orgName: string, existingUsernames: string[]): string {
  const baseWords = orgName
    .toUpperCase()
    .replace(/\b(LTD|LIMITED|INC|PLC|NG|NIGERIA|THE|AND)\b/g, '')
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 16)
  const base = baseWords || 'ORG'
  const taken = new Set(existingUsernames.map((u) => u.toUpperCase()))
  if (!taken.has(base)) return base
  let suffix = 2
  while (taken.has(`${base}-${suffix}`)) suffix++
  return `${base}-${suffix}`
}

export function signTicketQrPayload(eventId: string, ticketCode: string): string {
  const sig = createHmac('sha256', env.qrSigningSecret)
    .update(`${eventId}:${ticketCode}`)
    .digest('hex')
    .slice(0, 16)
  return `PASS1.${eventId}.${ticketCode}.${sig}`
}

export function verifyTicketQrPayload(payload: string): { valid: boolean; eventId?: string; ticketCode?: string } {
  const parts = payload.trim().split('.')
  if (parts.length !== 4 || parts[0] !== 'PASS1') return { valid: false }
  const [, eventId, ticketCode, providedSig] = parts
  const expected = createHmac('sha256', env.qrSigningSecret)
    .update(`${eventId}:${ticketCode}`)
    .digest('hex')
    .slice(0, 16)
  const a = Buffer.from(providedSig, 'utf8')
  const b = Buffer.from(expected, 'utf8')
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { valid: false }
  return { valid: true, eventId, ticketCode }
}

export function verifyPaystackSignature(rawBody: string, signatureHeader: string | undefined): boolean {
  if (!env.paystackSecretKey || !signatureHeader) return false
  const expected = createHmac('sha512', env.paystackSecretKey).update(rawBody).digest('hex')
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(signatureHeader.trim(), 'utf8')
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}
