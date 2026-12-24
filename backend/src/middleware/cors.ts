import cors, { type CorsOptions } from 'cors'
import { env } from '../lib/env'

/**
 * Strict credentialed CORS configuration for Vercel frontend <-> Render backend.
 * NEVER uses wildcard `*` with `credentials: true`.
 */
const corsOptions: CorsOptions = {
  origin(origin, callback) {
    // Allow non-browser requests (health checks, server-to-server webhooks)
    if (!origin) return callback(null, true)
    const normalized = origin.replace(/\/+$/, '')
    if (env.allowedOrigins.includes(normalized)) {
      return callback(null, true)
    }
    return callback(new Error(`Origin ${origin} is not allowed by PASS CORS policy.`))
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-Requested-With'],
  maxAge: 86400,
}

export const corsMiddleware = cors(corsOptions)
