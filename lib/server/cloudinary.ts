import { createHash } from 'node:crypto'

export interface CloudinaryConfig {
  cloudName: string
  apiKey: string
  apiSecret: string
}

export function getCloudinaryConfig(): CloudinaryConfig | null {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim()
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim()
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim()
  if (!cloudName || !apiKey || !apiSecret) return null
  return { cloudName, apiKey, apiSecret }
}

function signParams(params: Record<string, string>, apiSecret: string): string {
  const sorted = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&')
  return createHash('sha1').update(`${sorted}${apiSecret}`).digest('hex')
}

export async function uploadBannerToCloudinary(params: {
  buffer: Buffer
  mimeType: string
  folder: string
  publicId: string
}): Promise<
  | { ok: true; url: string; publicId: string; width?: number; height?: number }
  | { ok: false; configured: boolean; error: string }
> {
  const cfg = getCloudinaryConfig()
  if (!cfg) {
    return {
      ok: false,
      configured: false,
      error:
        'Cloud image storage is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in Vercel Environment Variables.',
    }
  }

  try {
    const timestamp = String(Math.floor(Date.now() / 1000))
    const signable = {
      folder: params.folder,
      public_id: params.publicId,
      timestamp,
    }
    const signature = signParams(signable, cfg.apiSecret)

    const form = new FormData()
    const base64 = params.buffer.toString('base64')
    form.append('file', `data:${params.mimeType};base64,${base64}`)
    form.append('api_key', cfg.apiKey)
    form.append('timestamp', timestamp)
    form.append('folder', params.folder)
    form.append('public_id', params.publicId)
    form.append('signature', signature)

    const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`, {
      method: 'POST',
      body: form,
    })

    const json = await res.json().catch(() => ({}))
    if (!res.ok || !json?.secure_url) {
      return {
        ok: false,
        configured: true,
        error: json?.error?.message || `Cloudinary upload failed (HTTP ${res.status}).`,
      }
    }

    return {
      ok: true,
      url: String(json.secure_url),
      publicId: String(json.public_id),
      width: typeof json.width === 'number' ? json.width : undefined,
      height: typeof json.height === 'number' ? json.height : undefined,
    }
  } catch (err) {
    return {
      ok: false,
      configured: true,
      error: err instanceof Error ? err.message : 'Network error uploading to cloud storage.',
    }
  }
}

export async function deleteBannerFromCloudinary(publicId: string): Promise<boolean> {
  const cfg = getCloudinaryConfig()
  if (!cfg || !publicId) return false
  try {
    const timestamp = String(Math.floor(Date.now() / 1000))
    const signature = signParams({ public_id: publicId, timestamp }, cfg.apiSecret)
    const form = new FormData()
    form.append('public_id', publicId)
    form.append('api_key', cfg.apiKey)
    form.append('timestamp', timestamp)
    form.append('signature', signature)
    const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/destroy`, {
      method: 'POST',
      body: form,
    })
    return res.ok
  } catch {
    return false
  }
}
