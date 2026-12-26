import { randomBytes } from 'node:crypto'
import { adminRequest } from '@/lib/admin-auth'
import { r2ReadTextResult, updateJson } from '@/lib/r2'
import { key, empty, report } from '@/lib/script-stats'
const json = (data: object, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
export async function GET(req: Request) {
  if (!adminRequest(req)) return json({}, 401)
  try {
    const raw = await r2ReadTextResult(key)
    if (raw.status === 'unavailable') return json({}, 503)
    return json(report(raw.status === 'found' ? JSON.parse(raw.value) : empty(), Date.now()))
  } catch {
    return json({}, 503)
  }
}
export async function POST(req: Request) {
  if (!adminRequest(req)) return json({}, 401)
  const body = await req.json().catch(() => null)
  if (!['create', 'pause', 'resume', 'rotate'].includes(body?.action)) return json({}, 400)
  try {
    let changed = false
    await updateJson(key, empty, (s) => {
      changed = false
      if (body.id !== s.id || (body.action === 'create') !== !s.id) return false
      if (body.action === 'create' || body.action === 'rotate') {
        s.id = 'vh_' + randomBytes(16).toString('hex')
        s.sessions = {}
        if (!s.created) s.created = Date.now()
      } else {
        s.paused = body.action === 'pause'
        if (s.paused) s.sessions = {}
      }
      changed = true
      return true
    })
    return json({ changed }, changed ? 200 : 409)
  } catch {
    return json({}, 503)
  }
}
