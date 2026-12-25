/**
 * Key/value storage — now powered by Cloudflare R2.
 *
 * Keeps the exact same API surface as the old Vercel-KV implementation
 * (`KV_KEYS`, `ensureSeeded`, `kvGet`, `kvSet`, `kvDel`) so every existing
 * API route works unchanged. Each key is stored as a small text object in
 * your R2 bucket under the `kv/` prefix.
 */

import { r2GetText, r2Put, r2Delete, r2Configured, r2ReadTextResult } from './r2'

export const KV_KEYS = {
  CONTENT: 'voidhub:content',
  GAMES: 'voidhub:games',
  LOADER_SCRIPT: 'voidhub:loader_script',
  RAW_SCRIPT_URL: 'voidhub:raw_script_url',
  ENDPOINT_URL: 'voidhub:endpoint_url',
  SCRIPT_MAPPINGS: 'voidhub:script_mappings',
  GAMELIST_LUA: 'voidhub:gamelist_lua',
  DISCORD: 'voidhub:discord',
  TAGLINE: 'voidhub:tagline',
  MAINTENANCE: 'voidhub:maintenance',
  EXECUTORS: 'voidhub:executors',
  ANALYTICS: 'voidhub:analytics',
  SITE_LINKS: 'voidhub:site_links',
  KEY_PAGE: 'voidhub:key_page',
  SHOP_PRODUCTS: 'voidhub:shop_products',
  /** Random token written alongside the product blob — see `mutateProducts`. */
  SHOP_PRODUCTS_REV: 'voidhub:shop_products_rev',
  SHOP_ORDERS: 'voidhub:shop_orders',
  SHOP_ORDER_PREFIX: 'voidhub:shop_order:',
  SHOP_EMAIL_TEMPLATE: 'voidhub:shop_email_template',
  SEEDED: 'voidhub:seeded',
  // Passkeys
  PASSKEY_CREDENTIAL: 'voidhub:passkey_credential',
  PASSKEY_CHALLENGE: 'voidhub:passkey_challenge',
  // Discord member management
  DISCORD_MEMBERS: 'voidhub:discord_members',
  DISCORD_OAUTH_STATE: 'voidhub:discord_oauth_state',
  // Site-managed credentials (replaces env vars)
  CONFIG: 'voidhub:config',
  // MCP server
  MCP_CONFIG: 'voidhub:mcp_config',
  MCP_STATE: 'voidhub:mcp_state',
  // FlowAuth integration
  FLOWAUTH: 'voidhub:flowauth',
} as const

export interface SiteConfig {
  discordClientId?: string
  discordClientSecret?: string
  discordBotToken?: string
  discordGuildId?: string
  discordVerifiedRoleId?: string
}

export interface DiscordMember {
  discordId: string
  username: string
  displayName: string
  avatar: string | null
  roles: string[]
  joinedAt: string
  verifiedAt: string
  accessToken?: string
  refreshToken?: string
  tokenExpiry?: number
  guildJoinedAt?: string
  banned?: boolean
}

export interface PasskeyCredential {
  id: string
  publicKey: string
  counter: number
  createdAt: string
}

export interface Executor {
  name: string
  status: 'supported' | 'unsupported'
  icon?: string
  websiteUrl?: string
  discordUrl?: string
}

/** Default executor compatibility list (used until edited in admin). */
export const DEFAULT_EXECUTORS: Executor[] = [
  { name: 'Potassium', status: 'supported' },
  { name: 'Seliware', status: 'supported' },
  { name: 'Madium', status: 'supported' },
  { name: 'Cosmic', status: 'supported' },
  { name: 'Macsploit', status: 'supported' },
  { name: 'Volt', status: 'supported' },
  { name: 'Delta', status: 'supported' },
  { name: 'Codex', status: 'supported' },
  { name: 'Wave', status: 'supported' },
  { name: 'Real', status: 'supported', discordUrl: 'https://discord.gg/projectreal' },
  { name: 'Xeno', status: 'unsupported' },
  { name: 'Solara', status: 'unsupported' },
  { name: 'Velocity', status: 'unsupported' },
  { name: 'Ronix', status: 'unsupported' },
  { name: 'Arceus X', status: 'unsupported' },
]

/**
 * Normalize a stored executor entry into the current shape. Migrates the
 * old single `link`/`linkLabel` fields (pre website/discord split) into
 * `websiteUrl` or `discordUrl` by sniffing the URL/label for "discord".
 */
export function normalizeExecutor(raw: any): Executor {
  const name = String(raw?.name || '').trim()
  const status: Executor['status'] = raw?.status === 'unsupported' ? 'unsupported' : 'supported'
  const entry: Executor = { name, status }
  if (typeof raw?.icon === 'string' && raw.icon.trim()) entry.icon = raw.icon.trim()

  if (typeof raw?.websiteUrl === 'string' && raw.websiteUrl.trim()) entry.websiteUrl = raw.websiteUrl.trim()
  if (typeof raw?.discordUrl === 'string' && raw.discordUrl.trim()) entry.discordUrl = raw.discordUrl.trim()

  // Legacy fallback: single `link` + optional `linkLabel`
  if (!entry.websiteUrl && !entry.discordUrl && typeof raw?.link === 'string' && raw.link.trim()) {
    const link = raw.link.trim()
    const looksLikeDiscord = /discord\.(gg|com)/i.test(link) || /discord/i.test(String(raw?.linkLabel || ''))
    if (looksLikeDiscord) entry.discordUrl = link
    else entry.websiteUrl = link
  }

  return entry
}

function keyFor(key: string): string {
  // "voidhub:discord" -> "kv/voidhub__discord.txt"
  return `kv/${key.replace(/[^a-zA-Z0-9_-]/g, '__')}.txt`
}

const DEFAULT_LOADER_SCRIPT = `-- VoidHub Loader
-- This script is served to executors via /api/loader
local placeId = game.PlaceId
print("[VoidHub] Loader started for place " .. tostring(placeId))
`

const SEED_DEFAULTS: Record<string, string> = {
  [KV_KEYS.DISCORD]: 'https://discord.gg/YcWcy6AgcN',
  [KV_KEYS.TAGLINE]: 'Free. Powerful. No Limits.',
  [KV_KEYS.MAINTENANCE]: 'false',
  [KV_KEYS.LOADER_SCRIPT]: DEFAULT_LOADER_SCRIPT,
  [KV_KEYS.ENDPOINT_URL]: '',
  [KV_KEYS.RAW_SCRIPT_URL]: '',
  [KV_KEYS.SCRIPT_MAPPINGS]: '[]',
}

let _seedPromise: Promise<void> | null = null

/** Seed default values into R2 on first boot (no-op if already seeded). */
export async function ensureSeeded(): Promise<void> {
  if (!r2Configured) return
  if (!_seedPromise) {
    _seedPromise = (async () => {
      try {
        const already = await r2GetText(keyFor(KV_KEYS.SEEDED))
        if (already) return
        console.log('[voidhub] First boot - seeding R2 KV defaults...')
        await Promise.all(
          Object.entries(SEED_DEFAULTS).map(([k, v]) =>
            r2Put(keyFor(k), v, 'text/plain'),
          ),
        )
        await r2Put(keyFor(KV_KEYS.SEEDED), 'true', 'text/plain')
        console.log('[voidhub] R2 KV seeding complete.')
      } catch (e) {
        console.error('[voidhub] ensureSeeded error:', e)
        _seedPromise = null
      }
    })()
  }
  return _seedPromise
}

/** kvGet — returns the stored value as a string, or null if missing. */
export async function kvGet(key: string): Promise<string | null> {
  await ensureSeeded()
  return r2GetText(keyFor(key))
}

/** Read without treating a storage failure as an absent key. Does not seed defaults. */
export function kvReadResult(key: string) {
  return r2ReadTextResult(keyFor(key))
}

/** kvSet — stores a string value. Returns true on success. */
export async function kvSet(key: string, value: string): Promise<boolean> {
  const {withHistory} = await import('./history')
  return withHistory(keyFor(key),value,()=>r2Put(keyFor(key), value, 'text/plain'))
}

export async function kvDel(key: string): Promise<boolean> {
  return r2Delete(keyFor(key))
}

/** Current Discord invite. */
export const DISCORD_INVITE = 'https://discord.gg/YcWcy6AgcN'
// Invites that were replaced; if one is still saved in R2, serve the new one instead.
const RETIRED_INVITES = ['kPPsdZtndn', 'UrTqzfq9DF', 'Vcz9zHhTjp']

/** The saved Discord link, falling back to (or upgrading to) DISCORD_INVITE. */
export function discordLink(saved: string | null | undefined): string {
  const v = saved?.trim()
  if (!v || RETIRED_INVITES.some(code => v.includes(code))) return DISCORD_INVITE
  return v
}
