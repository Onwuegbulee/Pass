import { createHmac, timingSafeEqual } from 'node:crypto'

export function getPaystackSecretKey(): string | null {
  return process.env.PAYSTACK_SECRET_KEY?.trim() || null
}

/**
 * Verifies a Paystack webhook HMAC-SHA512 signature (`x-paystack-signature`).
 */
export function verifyPaystackSignature(rawBody: string, signatureHeader: string | null): boolean {
  const secret = getPaystackSecretKey()
  if (!secret || !signatureHeader) return false
  const expected = createHmac('sha512', secret).update(rawBody).digest('hex')
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(signatureHeader.trim(), 'utf8')
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export async function initializePaystackPayment(params: {
  email: string
  amountNgn: number
  reference: string
  callbackUrl: string
  metadata?: Record<string, unknown>
}): Promise<
  | { ok: true; authorizationUrl: string; accessCode: string; reference: string }
  | { ok: false; configured: boolean; error: string }
> {
  const secret = getPaystackSecretKey()
  if (!secret) {
    return {
      ok: false,
      configured: false,
      error: 'PAYSTACK_SECRET_KEY is not configured in the server environment.',
    }
  }

  try {
    const res = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: params.email,
        amount: Math.round(params.amountNgn * 100), // Paystack expects kobo
        reference: params.reference,
        callback_url: params.callbackUrl,
        metadata: params.metadata,
      }),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok || !json?.status || !json?.data?.authorization_url) {
      return {
        ok: false,
        configured: true,
        error: json?.message || `Paystack initialization failed (HTTP ${res.status}).`,
      }
    }
    return {
      ok: true,
      authorizationUrl: json.data.authorization_url,
      accessCode: json.data.access_code,
      reference: json.data.reference,
    }
  } catch (err) {
    return {
      ok: false,
      configured: true,
      error: err instanceof Error ? err.message : 'Network error contacting Paystack.',
    }
  }
}

export async function verifyPaystackTransaction(reference: string): Promise<
  | { ok: true; status: string; amountNgn: number; channel: string; providerRef: string }
  | { ok: false; configured: boolean; error: string }
> {
  const secret = getPaystackSecretKey()
  if (!secret) {
    return {
      ok: false,
      configured: false,
      error: 'PAYSTACK_SECRET_KEY is not configured in the server environment.',
    }
  }

  try {
    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: { Authorization: `Bearer ${secret}` },
      },
    )
    const json = await res.json().catch(() => ({}))
    if (!res.ok || !json?.status || !json?.data) {
      return {
        ok: false,
        configured: true,
        error: json?.message || `Paystack verification failed (HTTP ${res.status}).`,
      }
    }
    return {
      ok: true,
      status: String(json.data.status),
      amountNgn: Math.round(Number(json.data.amount ?? 0) / 100),
      channel: String(json.data.channel ?? 'Card'),
      providerRef: String(json.data.id ?? reference),
    }
  } catch (err) {
    return {
      ok: false,
      configured: true,
      error: err instanceof Error ? err.message : 'Network error verifying Paystack transaction.',
    }
  }
}
