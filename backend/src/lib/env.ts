import 'dotenv/config'

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 10000),
  databaseUrl: process.env.DATABASE_URL || '',
  sessionSecret:
    process.env.PASS_SESSION_SECRET ||
    (process.env.NODE_ENV === 'production'
      ? ''
      : 'pass-dev-session-secret-change-in-production'),
  qrSigningSecret:
    process.env.PASS_QR_SIGNING_SECRET ||
    process.env.PASS_SESSION_SECRET ||
    'pass-dev-qr-secret-change-in-production',
  superAdminEmail: (process.env.PASS_SUPER_ADMIN_EMAIL || '').trim().toLowerCase(),
  superAdminPassword: process.env.PASS_SUPER_ADMIN_PASSWORD || '',
  allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  cookieDomain: process.env.COOKIE_DOMAIN?.trim() || undefined,
  publicAppUrl: (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, ''),
  paystackSecretKey: process.env.PAYSTACK_SECRET_KEY?.trim() || '',
  resendApiKey: process.env.RESEND_API_KEY?.trim() || '',
  fromEmail: process.env.PASS_FROM_EMAIL?.trim() || 'PASS <noreply@pass.ng>',
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME?.trim() || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY?.trim() || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET?.trim() || '',
}

export function assertCriticalEnv(): void {
  if (env.isProd) {
    if (!env.databaseUrl) {
      throw new Error('DATABASE_URL must be configured in production.')
    }
    if (!env.sessionSecret || env.sessionSecret.length < 24) {
      throw new Error('PASS_SESSION_SECRET must be set (min 24 chars) in production.')
    }
  }
}
