import { timingSafeEqual } from 'crypto'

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
  inputSchema: Record<string, unknown>
  call: (a: any) => { method: string; path: string; body?: unknown }
}

const obj = (properties: Record<string, unknown> = {}, required: string[] = []) => ({
  type: 'object', properties, required, additionalProperties: false,
})

const TOOLS: Tool[] = [
  { name: 'site_health', description: 'Check storage (R2) and site health.', inputSchema: obj(), call: () => ({ method: 'GET', path: '/api/admin/health' }) },
  { name: 'get_analytics', description: 'Get loader/executions analytics.', inputSchema: obj(), call: () => ({ method: 'GET', path: '/api/admin/analytics' }) },
  { name: 'get_settings', description: 'Get site settings (tagline, maintenance mode, links, Discord).', inputSchema: obj(), call: () => ({ method: 'GET', path: '/api/admin/settings' }) },
  { name: 'update_settings', description: 'Update site settings. Any of: tagline (string), maintenance (boolean), discord (invite URL), links (object of link URLs).',
    inputSchema: obj({ tagline: { type: 'string' }, maintenance: { type: 'boolean' }, discord: { type: 'string' }, links: { type: 'object' } }),
    call: (a) => ({ method: 'POST', path: '/api/admin/settings', body: a }) },
  { name: 'get_loader', description: 'Get the loader config: pasted script, hidden raw script URL, endpoint URL.', inputSchema: obj(), call: () => ({ method: 'GET', path: '/api/admin/loader' }) },
  { name: 'set_loader_script', description: 'Replace the Lua script served by /api/loader.', inputSchema: obj({ script: { type: 'string' } }, ['script']), call: (a) => ({ method: 'POST', path: '/api/admin/loader', body: { script: a.script } }) },
  { name: 'set_loader_raw_url', description: 'Set (or clear with empty string) the hidden raw script URL the loader proxies.', inputSchema: obj({ rawScriptUrl: { type: 'string' } }, ['rawScriptUrl']), call: (a) => ({ method: 'POST', path: '/api/admin/loader', body: { rawScriptUrl: a.rawScriptUrl } }) },
  { name: 'list_games', description: 'List games on the site.', inputSchema: obj(), call: () => ({ method: 'GET', path: '/api/admin/games' }) },
  { name: 'add_game', description: 'Add a game. Pass the game fields (e.g. name, placeId, image, description, etc.) as "game".', inputSchema: obj({ game: { type: 'object' } }, ['game']), call: (a) => ({ method: 'POST', path: '/api/admin/games', body: a.game }) },
  { name: 'update_game', description: 'Update a game. "game" must include its id plus the fields to change.', inputSchema: obj({ game: { type: 'object' } }, ['game']), call: (a) => ({ method: 'PUT', path: '/api/admin/games', body: a.game }) },
  { name: 'delete_game', description: 'Delete a game by id.', inputSchema: obj({ id: { type: 'string' } }, ['id']), call: (a) => ({ method: 'DELETE', path: '/api/admin/games', body: { id: a.id } }) },
  { name: 'list_executors', description: 'List executors shown on the status page.', inputSchema: obj(), call: () => ({ method: 'GET', path: '/api/admin/executors' }) },
  { name: 'save_executors', description: 'Save the executors list (send the same body shape that list_executors returns).', inputSchema: obj({ body: { type: 'object' } }, ['body']), call: (a) => ({ method: 'POST', path: '/api/admin/executors', body: a.body }) },
  { name: 'list_shop_products', description: 'List shop products.', inputSchema: obj(), call: () => ({ method: 'GET', path: '/api/admin/shop/products' }) },
  { name: 'list_shop_orders', description: 'List shop orders.', inputSchema: obj(), call: () => ({ method: 'GET', path: '/api/admin/shop/orders' }) },
  { name: 'admin_api_request', description: 'Escape hatch: call any other /api/admin/* endpoint (not auth or passkey).',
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

export async function POST(req: Request) {
  if (!authorized(req)) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { 'Content-Type': 'application/json', 'WWW-Authenticate': 'Bearer' } })
  }
  let msg: any
  try { msg = await req.json() } catch { return rpcErr(null, -32700, 'Parse error') }
  if (Array.isArray(msg)) return rpcErr(null, -32600, 'Batch requests are not supported')

  const { id, method, params } = msg || {}
  if (id === undefined) return new Response(null, { status: 202 }) // notification

  switch (method) {
    case 'initialize':
      return rpc(id, { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: { name: 'voidhub-admin', version: '1.0.0' } })
    case 'ping':
      return rpc(id, {})
    case 'tools/list':
      return rpc(id, { tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) })
    case 'tools/call': {
      const tool = TOOLS.find(t => t.name === params?.name)
      if (!tool) return rpcErr(id, -32602, `Unknown tool: ${params?.name}`)
      try { return rpc(id, await runTool(req, tool, params?.arguments)) }
      catch (e: any) { return rpc(id, { isError: true, content: [{ type: 'text', text: e?.message || 'Tool failed' }] }) }
    }
    default:
      return rpcErr(id, -32601, `Method not found: ${method}`)
  }
}

export async function GET() {
  return new Response('VoidHub MCP server. Use POST with a Bearer token.', { status: 405, headers: { Allow: 'POST' } })
}
