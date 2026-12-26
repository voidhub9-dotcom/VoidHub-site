import { isRateLimited, getClientIp } from '@/lib/rate-limit'
import { key, empty, apply, valid } from '@/lib/script-stats'
import { updateJson } from '@/lib/r2'

export async function POST(req: Request) {
  const reply = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })
  if (isRateLimited('script-events:' + getClientIp(req), 60, 60000)) return reply(429)
  if (!req.headers.get('content-type')?.startsWith('application/json')) return reply(415)
  if (Number(req.headers.get('content-length')) > 512 || !req.body) return reply(413)
  let event
  try {
    const reader = req.body.getReader()
    const bytes = new Uint8Array(512)
    let offset = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (offset + value.length > 512) {
        await reader.cancel()
        return reply(413)
      }
      bytes.set(value, offset)
      offset += value.length
    }
    event = JSON.parse(new TextDecoder().decode(bytes.subarray(0, offset)))
  } catch {
    return reply(400)
  }
  if (!valid(event)) return reply(400)
  try {
    let status = 503
    await updateJson(key, empty, (s) => {
      status = apply(s, event, Date.now())
      return status === 204
    })
    return reply(status)
  } catch {
    return reply(503)
  }
}
