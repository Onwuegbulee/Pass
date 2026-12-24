import { prisma } from '../lib/prisma'
import { ensureSuperAdminProvisioned } from '../services/provisioning'

async function main() {
  const reset = process.argv.includes('--reset')
  const result = await ensureSuperAdminProvisioned({ resetPassword: reset })
  console.log('Seed result:', result)
  await prisma.$disconnect()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
