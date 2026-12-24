import { NextResponse } from 'next/server';

/**
 * Headers for responses that depend on the caller's session (or mutate state).
 * `private` keeps shared caches (CDN/proxy) from storing it; `no-store` keeps
 * the browser from storing it. Without this Next.js defaults route responses
 * to `Cache-Control: public, max-age=0, must-revalidate`.
 */
export const NO_STORE_HEADERS = { 'Cache-Control': 'private, no-store' } as const;

type JsonInit = {
  status?: number;
  headers?: Record<string, string>;
};

/** NextResponse.json for session-dependent/private responses — never cached anywhere. */
export function noStoreJson(body: unknown, init?: JsonInit) {
  return NextResponse.json(body, {
    status: init?.status,
    headers: { ...(init?.headers || {}), ...NO_STORE_HEADERS },
  });
}
