import { timingSafeEqual } from 'crypto'
import { getMcpConfig, getMcpState, recordMcp, type PermId } from '@/lib/mcp-store'
import { randomBytes } from 'crypto'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * VoidHub MCP server (Streamable HTTP, JSON-RPC 2.0).
 *
 * Point an MCP client at  https://<your-site>/api/mcp  with the header
 *   Authorization: Bearer <MCP_API_KEY>
 *
 * Every tool calls the site's existing /api/admin/* endpoints, so the AI can do
 * exactly what the admin panel can do and nothing else.
 */

const PROTOCOL_VERSION = '2025-03-26'

type Tool = {
  name: string
  description: string
  perm: PermId
  inputSchema: Record<string, unknown>
  call: (a: any) => { method: string; path: string; body?: unknown }
}

const obj = (properties: Record<string, unknown> = {}, required: string[] = []) => ({
  type: 'object', properties, required, additionalProperties: false,
})

const TOOLS: Tool[] = [
  { name: 'site_health', perm: 'read', description: 'Check storage (R2) and site health.', inputSchema: obj(), call: () => ({ method: 'GET', path: '/api/admin/health' }) },
  { name: 'get_analytics', perm: 'read', description: 'Get recorded loader-request analytics; client execution is not verified.', inputSchema: obj(), call: () => ({ method: 'GET', path: '/api/admin/analytics' }) },
  { name: 'get_settings', perm: 'read', description: 'Get site settings (tagline, maintenance mode, links, Discord).', inputSchema: obj(), call: () => ({ method: 'GET', path: '/api/admin/settings' }) },
  { name: 'update_settings', perm: 'settings_write', description: 'Update site settings. Any of: tagline (string), maintenance (boolean), discord (invite URL), links (object of link URLs).',
    inputSchema: obj({ tagline: { type: 'string' }, maintenance: { type: 'boolean' }, discord: { type: 'string' }, links: { type: 'object' } }),
    call: (a) => ({ method: 'POST', path: '/api/admin/settings', body: a }) },
  { name: 'get_loader', perm: 'loader_read', description: 'Get the loader config: pasted script, hidden raw script URL, endpoint URL.', inputSchema: obj(), call: () => ({ method: 'GET', path: '/api/admin/loader' }) },
  { name: 'set_loader_script', perm: 'loader_write', description: 'Replace the Lua script served by /api/loader.', inputSchema: obj({ script: { type: 'string' } }, ['script']), call: (a) => ({ method: 'POST', path: '/api/admin/loader', body: { script: a.script } }) },
  { name: 'set_loader_raw_url', perm: 'loader_write', description: 'Set (or clear with empty string) the hidden raw script URL the loader proxies.', inputSchema: obj({ rawScriptUrl: { type: 'string' } }, ['rawScriptUrl']), call: (a) => ({ method: 'POST', path: '/api/admin/loader', body: { rawScriptUrl: a.rawScriptUrl } }) },
  { name: 'list_games', perm: 'read', description: 'List games on the site.', inputSchema: obj(), call: () => ({ method: 'GET', path: '/api/admin/games' }) },
  { name: 'add_game', perm: 'games_write', description: 'Add a game. Pass the game fields (e.g. name, placeId, image, description, etc.) as "game".', inputSchema: obj({ game: { type: 'object' } }, ['game']), call: (a) => ({ method: 'POST', path: '/api/admin/games', body: a.game }) },
  { name: 'update_game', perm: 'games_write', description: 'Update a game. "game" must include its id plus the fields to change.', inputSchema: obj({ game: { type: 'object' } }, ['game']), call: (a) => ({ method: 'PUT', path: '/api/admin/games', body: a.game }) },
  { name: 'delete_game', perm: 'games_write', description: 'Delete a game by id.', inputSchema: obj({ id: { type: 'string' } }, ['id']), call: (a) => ({ method: 'DELETE', path: '/api/admin/games', body: { id: a.id } }) },
  { name: 'list_executors', perm: 'read', description: 'List executors shown on the status page.', inputSchema: obj(), call: () => ({ method: 'GET', path: '/api/admin/executors' }) },
  { name: 'save_executors', perm: 'executors_write', description: 'Replace the whole executors list. Call list_executors first, edit it, then send the full array back.', inputSchema: obj({ executors: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, status: { type: 'string', enum: ['supported', 'unsupported'] }, websiteUrl: { type: 'string' }, discordUrl: { type: 'string' } }, required: ['name'] } } }, ['executors']), call: (a) => ({ method: 'POST', path: '/api/admin/executors', body: a.executors }) },
  { name: 'list_shop_products', perm: 'read', description: 'List shop products.', inputSchema: obj(), call: () => ({ method: 'GET', path: '/api/admin/shop/products' }) },
  { name: 'list_shop_orders', perm: 'read', description: 'List shop orders.', inputSchema: obj(), call: () => ({ method: 'GET', path: '/api/admin/shop/orders' }) },
  { name: 'admin_api_request', perm: 'raw_admin', description: 'Escape hatch: call any other /api/admin/* endpoint (not auth or passkey).',
    inputSchema: obj({ method: { type: 'string', enum: ['GET', 'POST', 'PUT', 'DELETE'] }, path: { type: 'string', description: 'Must start with /api/admin/' }, body: { type: 'object' } }, ['method', 'path']),
    call: (a) => ({ method: a.method, path: a.path, body: a.body }) },
]

function authorized(req: Request): boolean {
  const key = process.env.MCP_API_KEY
  if (!key || key.length < 16) return false
  const h = req.headers.get('authorization') || ''
  const got = h.startsWith('Bearer ') ? h.slice(7) : ''
  const a = Buffer.from(got), b = Buffer.from(key)
  return a.length === b.length && timingSafeEqual(a, b)
}

const rpc = (id: unknown, result: unknown) => Response.json({ jsonrpc: '2.0', id, result })
const rpcErr = (id: unknown, code: number, message: string) => Response.json({ jsonrpc: '2.0', id, error: { code, message } })

async function runTool(req: Request, tool: Tool, args: any) {
  const { method, path, body } = tool.call(args || {})
  if (!/^\/api\/admin\//.test(path) || /\/api\/admin\/(auth|passkey)/.test(path) || path.includes('..')) {
    return { isError: true, content: [{ type: 'text', text: 'Path not allowed' }] }
  }
  const res = await fetch(new URL(path, req.url), {
    method,
    headers: { 'x-admin-key': process.env.ADMIN_PASSWORD || '', 'Content-Type': 'application/json' },
    body: body !== undefined && method !== 'GET' ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  })
  const text = await res.text()
  return { isError: !res.ok, content: [{ type: 'text', text: text.slice(0, 100_000) || `HTTP ${res.status}` }] }
}

function ipOf(req: Request) {
  return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'
}

function summarize(args: any): string {
  try {
    const t = JSON.stringify(args ?? {}, (k, v) => (typeof v === 'string' && v.length > 80 ? v.slice(0, 80) + `…(${v.length} chars)` : v))
    return t.length > 300 ? t.slice(0, 300) + '…' : t
  } catch { return '' }
}

export async function POST(req: Request) {
  const ip = ipOf(req)
  if (!authorized(req)) {
    await recordMcp(s => { s.events.push({ t: Date.now(), sessionId: '-', client: 'unknown', type: 'unauthorized', detail: 'Bad or missing bearer key', ip }) })
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { 'Content-Type': 'application/json', 'WWW-Authenticate': 'Bearer' } })
  }
  const cfg = await getMcpConfig()
  if (!cfg.enabled) return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'MCP access is switched off in the admin panel' } }, { status: 503 })

  let msg: any
  try { msg = await req.json() } catch { return rpcErr(null, -32700, 'Parse error') }
  if (Array.isArray(msg)) return rpcErr(null, -32600, 'Batch requests are not supported')

  const { id, method, params } = msg || {}
  const sessionId = req.headers.get('mcp-session-id') || ''
  const now = Date.now()

  // Resolve which client this is (set at initialize, remembered by session id)
  let clientName = 'unknown'
  if (sessionId) {
    const st = await getMcpState()
    const c = st.clients.find(x => x.sessionId === sessionId)
    if (c) clientName = `${c.name}${c.version ? ' ' + c.version : ''}`
  }

  if (id === undefined) return new Response(null, { status: 202 }) // notification

  switch (method) {
    case 'initialize': {
      const sid = randomBytes(12).toString('hex')
      const name = String(params?.clientInfo?.name || 'unknown client').slice(0, 60)
      const version = String(params?.clientInfo?.version || '').slice(0, 20)
      await recordMcp(s => {
        s.clients.push({ sessionId: sid, name, version, firstSeen: now, lastSeen: now, calls: 0, ip })
        s.events.push({ t: now, sessionId: sid, client: name, type: 'connect', detail: `Connected${version ? ' (v' + version + ')' : ''}`, ip })
      })
      const res = rpc(id, { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: { name: 'voidhub-admin', version: '1.1.0' } })
      res.headers.set('Mcp-Session-Id', sid)
      return res
    }
    case 'ping':
      return rpc(id, {})
    case 'tools/list': {
      const visible = TOOLS.filter(t => cfg.permissions[t.perm])
      return rpc(id, { tools: visible.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) })
    }
    case 'tools/call': {
      const tool = TOOLS.find(t => t.name === params?.name)
      if (!tool) return rpcErr(id, -32602, `Unknown tool: ${params?.name}`)
      const detail = summarize(params?.arguments)
      if (!cfg.permissions[tool.perm]) {
        await recordMcp(s => { s.events.push({ t: now, sessionId, client: clientName, type: 'denied', tool: tool.name, detail: `Blocked: "${tool.perm}" permission is off`, ip }) })
        return rpc(id, { isError: true, content: [{ type: 'text', text: `Permission denied: the site owner has turned off "${tool.perm}" for MCP.` }] })
      }
      const t0 = Date.now()
      let out: any
      try { out = await runTool(req, tool, params?.arguments) }
      catch (e: any) { out = { isError: true, content: [{ type: 'text', text: e?.message || 'Tool failed' }] } }
      const ms = Date.now() - t0
      await recordMcp(s => {
        const c = s.clients.find(x => x.sessionId === sessionId)
        if (c) { c.calls++; c.lastSeen = Date.now() }
        s.events.push({ t: Date.now(), sessionId, client: clientName, type: out.isError ? 'error' : 'tool', tool: tool.name, detail, ms, ip })
      })
      return rpc(id, out)
    }
    default:
      return rpcErr(id, -32601, `Method not found: ${method}`)
  }
}

export async function GET() {
  return new Response('VoidHub MCP server. Use POST with a Bearer token.', { status: 405, headers: { Allow: 'POST' } })
}
