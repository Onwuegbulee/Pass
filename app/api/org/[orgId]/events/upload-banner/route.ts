import { NextResponse, type NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import { getSessionFromCookies } from '@/lib/server/auth'
import {
  deleteBannerFromCloudinary,
  uploadBannerToCloudinary,
} from '@/lib/server/cloudinary'

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_BYTES = 5 * 1024 * 1024 // 5 MB

async function authorizeOrg(orgId: string) {
  const active = await getSessionFromCookies()
  if (!active) {
    return { ok: false as const, status: 401, error: 'Authentication required.' }
  }
  if (
    active.principalType !== 'SUPER_ADMIN' &&
    !(active.principalType === 'ORGANISATION_ACCOUNT' && active.organisationAccount?.organisationId === orgId)
  ) {
    return {
      ok: false as const,
      status: 403,
      error: 'Forbidden. You can only upload banners for your own organisation.',
    }
  }
  return { ok: true as const }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ orgId: string }> },
) {
  const { orgId } = await context.params
  const auth = await authorizeOrg(orgId)
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status })

  try {
    const formData = await req.formData()
    const file = formData.get('file')
    const previousPublicId = String(formData.get('previousPublicId') ?? '').trim()

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Please select an image file to upload.' }, { status: 400 })
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: 'Unsupported file format. Please upload a JPG, PNG, or WebP image.' },
        { status: 400 },
      )
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: 'File is too large. Maximum allowed banner size is 5 MB.' },
        { status: 400 },
      )
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const publicId = `banner-${randomUUID().slice(0, 12)}`
    const folder = `pass/events/${orgId.replace(/[^a-zA-Z0-9_-]/g, '')}`

    const uploaded = await uploadBannerToCloudinary({
      buffer,
      mimeType: file.type,
      folder,
      publicId,
    })

    if (!uploaded.ok) {
      return NextResponse.json(
        { error: uploaded.error, configured: uploaded.configured },
        { status: uploaded.configured ? 502 : 503 },
      )
    }

    // Safely clean up the previous banner belonging to this organisation
    if (previousPublicId && previousPublicId.startsWith(`${folder}/`)) {
      await deleteBannerFromCloudinary(previousPublicId)
    }

    return NextResponse.json({
      ok: true,
      url: uploaded.url,
      publicId: uploaded.publicId,
      width: uploaded.width,
      height: uploaded.height,
    })
  } catch {
    return NextResponse.json({ error: 'Unable to process image upload.' }, { status: 500 })
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ orgId: string }> },
) {
  const { orgId } = await context.params
  const auth = await authorizeOrg(orgId)
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => ({}))
  const publicId = String(body?.publicId ?? '').trim()
  const folder = `pass/events/${orgId.replace(/[^a-zA-Z0-9_-]/g, '')}`
  if (!publicId || !publicId.startsWith(`${folder}/`)) {
    return NextResponse.json({ error: 'Invalid banner reference.' }, { status: 400 })
  }

  const deleted = await deleteBannerFromCloudinary(publicId)
  return NextResponse.json({ ok: deleted })
}
