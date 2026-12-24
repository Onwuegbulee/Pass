import cookieParser from 'cookie-parser'
import express from 'express'
import helmet from 'helmet'
import { corsMiddleware } from '../middleware/cors'
import { errorHandler } from '../middleware/error'
import { authRouter } from '../routes/auth'
import { commandRouter } from '../routes/command'
import { healthRouter } from '../routes/health'
import { orgRouter } from '../routes/org'
import { paymentsRouter, publicRouter } from '../routes/public'

export function createApp() {
  const app = express()
  app.set('trust proxy', 1)

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
  app.use(corsMiddleware)
  app.use(cookieParser())

  // Preserve raw body for Paystack HMAC-SHA512 webhook verification
  app.use('/api/payments/paystack/webhook', express.raw({ type: 'application/json' }), (req, _res, next) => {
    if (Buffer.isBuffer(req.body)) req.body = req.body.toString('utf8')
    next()
  })

  app.use(express.json({ limit: '2mb' }))

  app.use('/', healthRouter)
  app.use('/api/auth', authRouter)
  app.use('/api/command', commandRouter)
  app.use('/api/org', orgRouter)
  app.use('/api/public', publicRouter)
  app.use('/api/payments', paymentsRouter)

  app.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' })
  })

  app.use(errorHandler)
  return app
}
