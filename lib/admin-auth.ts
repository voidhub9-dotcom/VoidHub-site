import { createHmac, timingSafeEqual } from 'crypto'

/**
 * Admin auth. The x-admin-key header accepts either:
 *   - the ADMIN_PASSWORD env var, or
 *   - a signed, expiring session token minted after a successful passkey sign-in.
 * If ADMIN_PASSWORD is not set, nothing is accepted (no default password).
 */
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  return ab.length === bb.length && timingSafeEqual(ab, bb)
}

function sign(exp: string, secret: string): string {
  return createHmac('sha256', secret).update(`vh1.${exp}`).digest('base64url')
}

export function mintAdminToken(ttl = TOKEN_TTL_MS): string | null {
  const secret = process.env.ADMIN_PASSWORD
  if (!secret) return null
  const exp = String(Date.now() + ttl)
  return `vh1.${exp}.${sign(exp, secret)}`
}

export function isAdminKey(key: unknown): boolean {
  const secret = process.env.ADMIN_PASSWORD
  if (!secret || typeof key !== 'string' || key.length === 0) return false
  if (safeEqual(key, secret)) return true
  const parts = key.split('.')
  if (parts.length !== 3 || parts[0] !== 'vh1') return false
  const exp = Number(parts[1])
  if (!Number.isFinite(exp) || exp < Date.now()) return false
  return safeEqual(parts[2], sign(parts[1], secret))
}

import { NextResponse } from 'next/server'

const cookie = process.env.NODE_ENV === 'production' ? '__Host-voidhub' : 'voidhub-local'
export function sameSite(req: Request) {
  const origin = req.headers.get('origin')
  return (
    !origin ||
    // The public domain sits behind a proxy whose upstream Host can differ.
    origin === 'https://www.voidon.top' ||
    origin === 'https://' + req.headers.get('host') ||
    (process.env.NODE_ENV !== 'production' && origin === new URL(req.url).origin)
  )
}

export function adminRequest(req: Request) {
  if (!sameSite(req)) return false
  // Existing non-browser API integrations may still authenticate explicitly.
  if (isAdminKey(req.headers.get('x-admin-key'))) return true
  const raw = req.headers
    .get('cookie')
    ?.split(/;\s*/)
    .find((pair) => pair.startsWith(cookie + '='))
  const token = raw?.slice(cookie.length + 1)
  return !!token && token.startsWith('vh1.') && isAdminKey(token)
}

export function sessionResponse(remember: boolean, clear = false) {
  const token = clear ? '' : mintAdminToken(remember ? TOKEN_TTL_MS : 12 * 3600_000)
  if (token === null) return NextResponse.json({ ok: false }, { status: 503 })
  const res = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  res.cookies.set(cookie, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    ...(clear ? { maxAge: 0 } : remember ? { maxAge: TOKEN_TTL_MS / 1000 } : {}),
  })
  return res
}
