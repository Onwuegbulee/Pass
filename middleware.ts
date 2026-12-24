import { NextResponse, type NextRequest } from 'next/server'

const PUBLIC_PATHS = [
  '/login',
  '/superadmin',
  '/forgot-password',
  '/reset-password',
  '/monitor',
  '/orders/',
  '/api/auth/login',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/monitor',
  '/api/public',
  '/api/payments/paystack/webhook',
]

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  if (
    pathname.startsWith('/_next') ||
    (pathname.startsWith('/events/') && /\.(png|jpg|jpeg|svg|webp)$/i.test(pathname)) ||
    pathname.startsWith('/pass-mark') ||
    pathname.startsWith('/icon') ||
    pathname.startsWith('/apple-icon') ||
    pathname === '/favicon.ico'
  ) {
    return NextResponse.next()
  }

  const isPublicEventPage = pathname.startsWith('/events/') && pathname.length > '/events/'.length
  const isSuperAdminPublic =
    pathname === '/superadmin' || pathname === '/superadmin/forgot-password'
  const isPublic =
    isPublicEventPage ||
    isSuperAdminPublic ||
    PUBLIC_PATHS.some((p) => p !== '/superadmin' && (pathname === p || pathname.startsWith(`${p}`)))
  const hasSessionCookie = Boolean(req.cookies.get('pass_session')?.value)

  // Redirect unauthenticated visitors accessing protected pages to /superadmin (for /superadmin/*) or /login
  if (!isPublic && !hasSessionCookie && !pathname.startsWith('/api/')) {
    const loginPath = pathname.startsWith('/superadmin/') ? '/superadmin' : '/login'
    const loginUrl = new URL(loginPath, req.url)
    if (pathname !== '/' && pathname !== '/superadmin/dashboard') {
      loginUrl.searchParams.set('next', pathname)
    }
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
