import { NextResponse, type NextRequest } from 'next/server'
import { getSessionFromCookies } from '@/lib/server/auth'
import {
  isShortGoogleMapsUrl,
  isSupportedGoogleMapsUrl,
  parseGoogleMapsCoordinates,
} from '@/lib/server/maps'

export async function POST(req: NextRequest) {
  const active = await getSessionFromCookies()
  if (!active) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  try {
    const body = await req.json()
    const input = String(body?.url ?? '').trim()
    if (!input) {
      return NextResponse.json({ error: 'Please paste a Google Maps link or coordinates.' }, { status: 400 })
    }

    // Direct coordinate extraction first (zero network call)
    const direct = parseGoogleMapsCoordinates(input)
    if (direct) {
      return NextResponse.json({
        ok: true,
        latitude: direct.latitude,
        longitude: direct.longitude,
        resolvedUrl: input,
        source: direct.source,
      })
    }

    if (!isSupportedGoogleMapsUrl(input)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            'Please provide a valid Google Maps URL (google.com/maps, maps.google.com, maps.app.goo.gl, or goo.gl) or enter latitude and longitude manually.',
        },
        { status: 400 },
      )
    }

    if (isShortGoogleMapsUrl(input)) {
      try {
        const res = await fetch(input, {
          method: 'GET',
          redirect: 'follow',
          signal: AbortSignal.timeout(6000),
          headers: { 'User-Agent': 'PASS-Venue-Resolver/1.0' },
        })
        const finalUrl = res.url || input
        const parsed = parseGoogleMapsCoordinates(finalUrl)
        if (parsed) {
          return NextResponse.json({
            ok: true,
            latitude: parsed.latitude,
            longitude: parsed.longitude,
            resolvedUrl: finalUrl,
            source: parsed.source,
          })
        }
        return NextResponse.json(
          {
            ok: false,
            resolvedUrl: finalUrl,
            error:
              'Short link resolved, but no exact coordinates were found in the URL. Please enter the venue latitude and longitude manually.',
          },
          { status: 422 },
        )
      } catch {
        return NextResponse.json(
          {
            ok: false,
            error:
              'Could not reach the shortened Google Maps link from the server. Please copy the full Google Maps URL or enter coordinates manually.',
          },
          { status: 502 },
        )
      }
    }

    return NextResponse.json(
      {
        ok: false,
        error:
          'Google Maps link looks valid, but coordinates could not be extracted automatically. Please enter latitude and longitude manually.',
      },
      { status: 422 },
    )
  } catch {
    return NextResponse.json({ error: 'Unable to resolve Google Maps link.' }, { status: 500 })
  }
}
