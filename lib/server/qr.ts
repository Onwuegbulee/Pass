import { createHmac, timingSafeEqual } from 'node:crypto'

function getQrSecret(): string {
  return process.env.PASS_QR_SIGNING_SECRET || process.env.PASS_SUPER_ADMIN_PASSWORD || 'pass-dev-qr-secret-change-in-prod'
}

/**
 * Produces a tamper-evident opaque QR credential containing zero personal data.
 * Format: `PASS1.<eventId>.<ticketCode>.<hmacHex16>`
 */
export function signTicketQrPayload(eventId: string, ticketCode: string): string {
  const message = `${eventId}:${ticketCode}`
  const sig = createHmac('sha256', getQrSecret()).update(message).digest('hex').slice(0, 16)
  return `PASS1.${eventId}.${ticketCode}.${sig}`
}

export function verifyTicketQrPayload(payload: string): {
  valid: boolean
  eventId?: string
  ticketCode?: string
} {
  if (!payload || typeof payload !== 'string') return { valid: false }
  const parts = payload.trim().split('.')
  if (parts.length !== 4 || parts[0] !== 'PASS1') return { valid: false }
  const [, eventId, ticketCode, providedSig] = parts
  if (!eventId || !ticketCode || !providedSig) return { valid: false }

  const expectedSig = createHmac('sha256', getQrSecret())
    .update(`${eventId}:${ticketCode}`)
    .digest('hex')
    .slice(0, 16)

  const a = Buffer.from(providedSig, 'utf8')
  const b = Buffer.from(expectedSig, 'utf8')
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { valid: false }
  }
  return { valid: true, eventId, ticketCode }
}
