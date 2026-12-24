export interface EmailResult {
  sent: boolean
  provider: 'resend' | 'unconfigured'
  id?: string
  reason?: string
}

/**
 * Real Resend email integration.
 * Never pretends an email was sent when RESEND_API_KEY is missing.
 */
export async function sendPassEmail(params: {
  to: string
  subject: string
  html: string
  text: string
}): Promise<EmailResult> {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.PASS_FROM_EMAIL || 'PASS <noreply@pass.ng>'

  if (!apiKey) {
    return {
      sent: false,
      provider: 'unconfigured',
      reason: 'RESEND_API_KEY is not configured in the environment.',
    }
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
    })

    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      return {
        sent: false,
        provider: 'resend',
        reason: json?.message || `Resend returned HTTP ${res.status}`,
      }
    }
    return { sent: true, provider: 'resend', id: json?.id }
  } catch (err) {
    return {
      sent: false,
      provider: 'resend',
      reason: err instanceof Error ? err.message : 'Network error sending email.',
    }
  }
}
