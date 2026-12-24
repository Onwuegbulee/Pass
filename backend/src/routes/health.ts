import { Router } from 'express'
import { checkDatabaseHealth } from '../lib/prisma'

export const healthRouter = Router()

healthRouter.get('/health', async (_req, res) => {
  const db = await checkDatabaseHealth()
  res.status(db.ok ? 200 : 503).json({
    ok: db.ok,
    service: 'pass-backend',
    database: db.ok ? 'connected' : 'unavailable',
    latencyMs: db.latencyMs,
    timestamp: new Date().toISOString(),
  })
})
