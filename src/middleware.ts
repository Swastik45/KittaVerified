import { NextRequest, NextResponse } from 'next/server';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * CSRF Origin guard for all state-changing API routes.
 * Blocks cross-origin POST/PUT/PATCH/DELETE requests from untrusted sites
 * before any route handler or database query runs.
 */
export function middleware(request: NextRequest) {
  if (!STATE_CHANGING_METHODS.has(request.method)) {
    return NextResponse.next();
  }

  const origin = request.headers.get('origin');
  // Non-browser clients (curl, server-to-server, smoke tests) omit Origin
  if (!origin) {
    return NextResponse.next();
  }

  let originHost: string;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return NextResponse.json(
      { error: 'Forbidden: invalid Origin header.' },
      { status: 403, headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  const allowedHosts = new Set<string>();
  const requestHost = request.headers.get('host')?.toLowerCase();
  if (requestHost) allowedHosts.add(requestHost);
  if (request.nextUrl.host) allowedHosts.add(request.nextUrl.host.toLowerCase());

  const configuredSite = process.env.NEXT_PUBLIC_SITE_URL;
  if (configuredSite) {
    try {
      allowedHosts.add(new URL(configuredSite).host.toLowerCase());
    } catch {
      // ignore malformed optional env var
    }
  }

  if (!allowedHosts.has(originHost)) {
    return NextResponse.json(
      { error: 'Forbidden: cross-origin request rejected.' },
      { status: 403, headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: '/api/:path*',
};
