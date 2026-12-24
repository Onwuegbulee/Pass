import { hashPassword } from '../lib/crypto'
import { env } from '../lib/env'
import { prisma } from '../lib/prisma'
import { writeAuditLog } from './audit'

/**
 * Idempotent Super Admin provisioning against PostgreSQL.
 * Reads PASS_SUPER_ADMIN_EMAIL and PASS_SUPER_ADMIN_PASSWORD from env vars.
 * Never overwrites an already-existing account's password unless --reset is passed.
 */
export async function ensureSuperAdminProvisioned(options: { resetPassword?: boolean } = {}) {
  if (!env.superAdminEmail || !env.superAdminPassword) {
    return { provisioned: false, reason: 'PASS_SUPER_ADMIN_EMAIL or PASS_SUPER_ADMIN_PASSWORD not set.' }
  }

  const existing = await prisma.superAdminUser.findUnique({
    where: { email: env.superAdminEmail },
  })

  if (!existing) {
    await prisma.superAdminUser.create({
      data: {
        username: 'superadmin',
        email: env.superAdminEmail,
        fullName: 'PASS Super Admin',
        role: 'Platform Owner',
        permissions: ['SUPER_ADMIN'],
        mustChangePassword: true,
        passwordHash: hashPassword(env.superAdminPassword),
        sessionVersion: 1,
        active: true,
      },
    })
    await writeAuditLog({
      actor: 'System Provisioning',
      actorType: 'SYSTEM',
      action: 'Provisioned initial Super Admin account',
      resource: env.superAdminEmail,
      outcome: 'Success',
    })
    return { provisioned: true, created: true }
  }

  if (options.resetPassword) {
    await prisma.$transaction([
      prisma.superAdminUser.update({
        where: { id: existing.id },
        data: {
          passwordHash: hashPassword(env.superAdminPassword),
          mustChangePassword: true,
          permissions: ['SUPER_ADMIN'],
          active: true,
          sessionVersion: { increment: 1 },
        },
      }),
      prisma.session.updateMany({
        where: { principalType: 'SUPER_ADMIN', principalId: existing.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ])
    await writeAuditLog({
      actor: 'System Provisioning',
      actorType: 'SYSTEM',
      action: 'Rotated Super Admin password and revoked sessions',
      resource: env.superAdminEmail,
      outcome: 'Success',
    })
    return { provisioned: true, reset: true }
  }

  return { provisioned: true, existed: true }
}
