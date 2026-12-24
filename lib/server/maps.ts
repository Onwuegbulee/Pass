export interface ParsedLocation {
  latitude: number
  longitude: number
  source: 'coordinates' | 'url_at' | 'url_query' | 'url_pb'
}

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  )
}

/**
 * Extracts latitude/longitude from common Google Maps URL formats or raw "lat, lng" pairs.
 */
export function parseGoogleMapsCoordinates(input: string): ParsedLocation | null {
  const trimmed = input.trim()
  if (!trimmed) return null

  // Raw coordinate pair: "4.8156, 7.0498" or "4.8156 7.0498"
  const rawMatch = trimmed.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)$/)
  if (rawMatch) {
    const lat = Number(rawMatch[1])
    const lng = Number(rawMatch[2])
    if (isValidLatLng(lat, lng)) {
      return { latitude: lat, longitude: lng, source: 'coordinates' }
    }
  }

  // !3dLAT!4dLNG (Google Maps place embed / protobuf param — most accurate venue pin)
  const pbMatch = trimmed.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/)
  if (pbMatch) {
    const lat = Number(pbMatch[1])
    const lng = Number(pbMatch[2])
    if (isValidLatLng(lat, lng)) {
      return { latitude: lat, longitude: lng, source: 'url_pb' }
    }
  }

  // @LAT,LNG,zoom in Google Maps URL
  const atMatch = trimmed.match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/)
  if (atMatch) {
    const lat = Number(atMatch[1])
    const lng = Number(atMatch[2])
    if (isValidLatLng(lat, lng)) {
      return { latitude: lat, longitude: lng, source: 'url_at' }
    }
  }

  // ?q=LAT,LNG | ?ll=LAT,LNG | ?query=LAT,LNG
  try {
    const url = new URL(trimmed)
    for (const key of ['q', 'll', 'query', 'center']) {
      const val = url.searchParams.get(key)
      if (!val) continue
      const qMatch = val.match(/(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/)
      if (qMatch) {
        const lat = Number(qMatch[1])
        const lng = Number(qMatch[2])
        if (isValidLatLng(lat, lng)) {
          return { latitude: lat, longitude: lng, source: 'url_query' }
        }
      }
    }
  } catch {
    // not a valid URL
  }

  return null
}

const ALLOWED_MAPS_HOSTS = [
  'google.com',
  'www.google.com',
  'maps.google.com',
  'goo.gl',
  'maps.app.goo.gl',
]

export function isSupportedGoogleMapsUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl.trim())
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false
    const host = url.hostname.toLowerCase()
    return ALLOWED_MAPS_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))
  } catch {
    return false
  }
}

export function isShortGoogleMapsUrl(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl.trim()).hostname.toLowerCase()
    return host === 'maps.app.goo.gl' || host === 'goo.gl'
  } catch {
    return false
  }
}

/**
 * Builds an embeddable map preview URL from verified coordinates.
 * Uses OpenStreetMap embed when no public Google Maps Embed API key is set,
 * or Google Maps Embed API when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is configured.
 */
export function buildMapPreviewEmbedUrl(lat: number, lng: number): string {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim()
  if (apiKey) {
    return `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(apiKey)}&q=${lat},${lng}&zoom=16`
  }
  const delta = 0.008
  const bbox = `${lng - delta},${lat - delta},${lng + delta},${lat + delta}`
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${lat},${lng}`
}
