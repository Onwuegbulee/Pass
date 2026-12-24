import { assertCriticalEnv, env } from '../lib/env'
import { prisma } from '../lib/prisma'
import { ensureSuperAdminProvisioned } from '../services/provisioning'
import { createApp } from './app'

async function start() {
  assertCriticalEnv()
  await prisma.$connect()
  await ensureSuperAdminProvisioned().catch((err) => {
    console.warn('[PASS startup] Super Admin auto-provision skipped:', err instanceof Error ? err.message : 'unknown')
  })

  const app = createApp()
  const server = app.listen(env.port, () => {
    console.log(`[PASS backend] Listening on port ${env.port} (${env.nodeEnv})`)
  })

  const shutdown = async (signal: string) => {
    console.log(`[PASS backend] Received ${signal}, shutting down gracefully…`)
    server.close(async () => {
      await prisma.$disconnect()
      process.exit(0)
    })
  }

  process.on('SIGTERM', () => void shutdown('SIGTERM'))
  process.on('SIGINT', () => void shutdown('SIGINT'))
}

start().catch((err) => {
  console.error('[PASS backend] Fatal startup error:', err)
  process.exit(1)
})
