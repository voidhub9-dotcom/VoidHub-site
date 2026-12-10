import { isAdminKey } from '@/lib/admin-auth'
import { getMcpConfig, setMcpConfig, getMcpState, clearMcpState, PERMISSION_GROUPS, type PermId } from '@/lib/mcp-store'

export const dynamic = 'force-dynamic'
const H = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }

export async function GET(req: Request) {
  if (!isAdminKey(req.headers.get('x-admin-key'))) return Response.json({ error: 'Unauthorized' }, { status: 401, headers: H })
  const [config, state] = await Promise.all([getMcpConfig(), getMcpState()])
  const site = (process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin).replace(/\/+$/, '')
  const key = process.env.MCP_API_KEY || ''
  return Response.json({
    config, groups: PERMISSION_GROUPS, clients: state.clients, events: state.events.slice(-100).reverse(),
    endpoint: `${site}/api/mcp`, keyConfigured: key.length >= 16, keyHint: key ? `${key.slice(0, 7)}…${key.slice(-4)}` : '',
    now: Date.now(),
  }, { headers: H })
}

export async function POST(req: Request) {
  if (!isAdminKey(req.headers.get('x-admin-key'))) return Response.json({ error: 'Unauthorized' }, { status: 401, headers: H })
  let body: any
  try { body = await req.json() } catch { return Response.json({ error: 'Invalid JSON' }, { status: 400, headers: H }) }
  if (body.clear === true) { await clearMcpState(); return Response.json({ ok: true }, { headers: H }) }
  const cur = await getMcpConfig()
  if (typeof body.enabled === 'boolean') cur.enabled = body.enabled
  if (body.permissions && typeof body.permissions === 'object') {
    for (const g of PERMISSION_GROUPS) {
      const v = body.permissions[g.id]
      if (typeof v === 'boolean') cur.permissions[g.id as PermId] = v
    }
  }
  const ok = await setMcpConfig(cur)
  return Response.json({ ok, config: cur }, { status: ok ? 200 : 500, headers: H })
}
