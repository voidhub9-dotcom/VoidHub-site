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

export function mintAdminToken(): string | null {
  const secret = process.env.ADMIN_PASSWORD
  if (!secret) return null
  const exp = String(Date.now() + TOKEN_TTL_MS)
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
