import { isRateLimited, getClientIp } from '@/lib/rate-limit'
import { createHash, timingSafeEqual } from 'node:crypto'
import { r2ReadTextResult, updateJson } from '@/lib/r2'
import { credentialPath, metricsPath, valid, ingest, empty } from '@/lib/runtime-metrics'

export async function POST(req: Request) {
  const auth = req.headers.get('authorization') || ''
  if (!/^Bearer [\w-]{43}$/.test(auth)) return new Response(null, { status: 401 })
  if (isRateLimited('heartbeat:' + getClientIp(req), 120, 10000)) return new Response(null, { status: 429 })
  const config = await r2ReadTextResult(credentialPath)
  if (config.status === 'unavailable') return new Response(null, { status: 503 })
  const actual = createHash('sha256').update(auth.slice(7)).digest()
  if (
    config.status !== 'found' ||
    !/^[a-f0-9]{64}$/.test(config.value) ||
    !timingSafeEqual(actual, Buffer.from(config.value, 'hex'))
  )
    return new Response(null, { status: 401 })
  if (Number(req.headers.get('content-length')) > 1024) return new Response(null, { status: 413 })
  const data = await req.json().catch(() => null)
  if (!valid(data)) return new Response(null, { status: 400 })
  try {
    await updateJson(metricsPath, empty, (state) => ingest(state, data, Date.now()))
    return new Response(null, { status: 204 })
  } catch {
    return new Response(null, { status: 503 })
  }
}
