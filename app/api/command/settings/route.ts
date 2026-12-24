import { NextResponse, type NextRequest } from 'next/server'
import { getClientMeta, getSessionFromCookies } from '@/lib/server/auth'
import { addAudit, readDb, writeDb } from '@/lib/server/store'

export async function PATCH(req: NextRequest) {
  const active = await getSessionFromCookies()
  if (!active || active.principalType !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Unauthorised.' }, { status: 401 })
  }

  const body = await req.json()
  const db = readDb()
  const { ip, userAgent } = getClientMeta(req)

  if (body.platformSettings) {
    db.platformSettings = {
      ...db.platformSettings,
      ...body.platformSettings,
    }
    addAudit(db, {
      actor: active.superAdmin?.fullName ?? 'Super Admin',
      actorType: 'SUPER_ADMIN',
      action: 'Updated PASS platform settings',
      resource: 'PlatformSettings',
      ip,
      userAgent,
      outcome: 'Success',
    })
  }

  if (body.publicPlatform) {
    db.publicPlatform = {
      ...db.publicPlatform,
      ...body.publicPlatform,
    }
    addAudit(db, {
      actor: active.superAdmin?.fullName ?? 'Super Admin',
      actorType: 'SUPER_ADMIN',
      action: 'Updated public platform configuration',
      resource: 'PublicPlatformConfig',
      ip,
      userAgent,
      outcome: 'Success',
    })
  }

  if (body.markNotificationsRead) {
    db.notifications = db.notifications.map((n) => ({ ...n, read: true }))
  }

  writeDb(db)
  return NextResponse.json({
    ok: true,
    platformSettings: db.platformSettings,
    publicPlatform: db.publicPlatform,
    notifications: db.notifications,
  })
}
