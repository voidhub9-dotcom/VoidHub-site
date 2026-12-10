import { kvGet, kvSet, KV_KEYS } from '@/lib/kv'

export const PERMISSION_GROUPS = [
  { id: 'read', label: 'Read site data', desc: 'Health, analytics, settings, games, executors, shop products and orders.', defaultOn: true },
  { id: 'games_write', label: 'Edit games', desc: 'Add, update and delete games.', defaultOn: true },
  { id: 'executors_write', label: 'Edit executors', desc: 'Change the executors list on the status page.', defaultOn: true },
  { id: 'settings_write', label: 'Edit settings', desc: 'Tagline, maintenance mode, Discord invite, links.', defaultOn: true },
  { id: 'loader_read', label: 'Read loader script', desc: 'See the saved Lua script and hidden raw URL.', defaultOn: false },
  { id: 'loader_write', label: 'Edit loader script', desc: 'Replace the script or raw URL served to executors.', defaultOn: false },
  { id: 'raw_admin', label: 'Raw admin API', desc: 'Call any other /api/admin endpoint (shop writes, uploads, email, Discord). Most powerful.', defaultOn: false },
] as const

export type PermId = typeof PERMISSION_GROUPS[number]['id']

export interface McpConfig { enabled: boolean; permissions: Record<PermId, boolean> }
export interface McpClient { sessionId: string; name: string; version: string; firstSeen: number; lastSeen: number; calls: number; ip: string }
export interface McpEvent { t: number; sessionId: string; client: string; type: 'connect' | 'tool' | 'denied' | 'error' | 'unauthorized'; tool?: string; detail?: string; ms?: number; ip: string }
export interface McpState { clients: McpClient[]; events: McpEvent[] }

export function defaultConfig(): McpConfig {
  const permissions = {} as Record<PermId, boolean>
  for (const g of PERMISSION_GROUPS) permissions[g.id] = g.defaultOn
  return { enabled: true, permissions }
}

export async function getMcpConfig(): Promise<McpConfig> {
  const d = defaultConfig()
  try {
    const raw = await kvGet(KV_KEYS.MCP_CONFIG)
    if (!raw) return d
    const p = JSON.parse(raw)
    return { enabled: p.enabled !== false, permissions: { ...d.permissions, ...(p.permissions || {}) } }
  } catch { return d }
}

export async function setMcpConfig(c: McpConfig) { return kvSet(KV_KEYS.MCP_CONFIG, JSON.stringify(c)) }

export async function getMcpState(): Promise<McpState> {
  try {
    const raw = await kvGet(KV_KEYS.MCP_STATE)
    if (!raw) return { clients: [], events: [] }
    const p = JSON.parse(raw)
    return { clients: p.clients || [], events: p.events || [] }
  } catch { return { clients: [], events: [] } }
}

const MAX_EVENTS = 150
const MAX_CLIENTS = 30

/** Best-effort update; never throws (logging must not break tool calls). */
export async function recordMcp(update: (s: McpState) => void) {
  try {
    const s = await getMcpState()
    update(s)
    s.events = s.events.slice(-MAX_EVENTS)
    s.clients = s.clients.sort((a, b) => b.lastSeen - a.lastSeen).slice(0, MAX_CLIENTS)
    await kvSet(KV_KEYS.MCP_STATE, JSON.stringify(s))
  } catch { /* ignore */ }
}

export async function clearMcpState() { return kvSet(KV_KEYS.MCP_STATE, JSON.stringify({ clients: [], events: [] })) }
