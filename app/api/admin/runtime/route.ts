import { createHash, randomBytes } from 'node:crypto'
import { adminRequest } from '@/lib/admin-auth'
import { r2ReadTextResult, r2Put } from '@/lib/r2'
import { metricsPath, credentialPath, pinPath, summarize, empty } from '@/lib/runtime-metrics'

const json = (data: object, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
export async function GET(req: Request) {
  if (!adminRequest(req)) return json({}, 401)
  try {
    const [data, auth, pin] = await Promise.all([metricsPath, credentialPath, pinPath].map(r2ReadTextResult))
    if ([data, auth, pin].some((d) => d.status === 'unavailable')) return json({}, 503)
    return json({
      ...summarize(data.status === 'found' ? JSON.parse(data.value) : empty(), Date.now()),
      configured: auth.status === 'found',
      pin: pin.status === 'found' && pin.value !== 'off' ? pin.value : '',
    })
  } catch {
    return json({}, 503)
  }
}
export async function POST(req: Request) {
  if (!adminRequest(req)) return json({}, 401)
  const body = await req.json().catch(() => null)
  if (body?.action === 'rotate') {
    const token = randomBytes(32).toString('base64url')
    const digest = createHash('sha256').update(token).digest('hex')
    return (await r2Put(credentialPath, digest)) ? json({ token }) : json({}, 503)
  }
  if (body?.action === 'pin' && typeof body.hash === 'string' && /^(?:[a-f0-9]{64})?$/.test(body.hash)) {
    return (await r2Put(pinPath, body.hash || 'off')) ? json({ ok: true }) : json({}, 503)
  }
  return json({}, 400)
}
