import { kvGet, kvSet, KV_KEYS } from './kv'

/**
 * FlowAuth integration settings, stored in R2-backed KV (same pattern as the
 * key page and shop configs). The account API token is write-only from the
 * admin UI: it is stored here, never returned to the browser, and only used
 * server-side to read project data from https://flowauth.net.
 */
export interface FlowAuthConfig {
  /** Master switch for the integration (and any site surface that uses it). */
  enabled: boolean
  /** FlowAuth account API token — server-side only. */
  apiToken: string
  /** FlowAuth project wired into this site. */
  projectId: number
  projectName: string
  /** Public loader for the project, e.g. https://flowauth.net/v1/loaders/<hash>.lua */
  loaderUrl: string
}

export const DEFAULT_FLOWAUTH: FlowAuthConfig = {
  enabled: false,
  apiToken: '',
  projectId: 6351,
  projectName: 'Aqua Hub',
  loaderUrl: 'https://flowauth.net/v1/loaders/647035931b7937d31d2c841c29b48894.lua',
}

const BASE = 'https://flowauth.net'

export async function loadFlowAuth(): Promise<FlowAuthConfig> {
  const raw = await kvGet(KV_KEYS.FLOWAUTH)
  if (!raw) return { ...DEFAULT_FLOWAUTH }
  try {
    const parsed = JSON.parse(raw) as Partial<FlowAuthConfig>
    return { ...DEFAULT_FLOWAUTH, ...parsed }
  } catch {
    return { ...DEFAULT_FLOWAUTH }
  }
}

export async function saveFlowAuth(patch: Partial<FlowAuthConfig>): Promise<FlowAuthConfig> {
  const current = await loadFlowAuth()
  const next: FlowAuthConfig = { ...current, ...patch }
  await kvSet(KV_KEYS.FLOWAUTH, JSON.stringify(next))
  return next
}

export class FlowAuthError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'FlowAuthError'
    this.status = status
  }
}

/** Authenticated GET against the FlowAuth API, returning the unwrapped `data`. */
export async function flowAuthGet<T = unknown>(
  cfg: FlowAuthConfig,
  path: string,
): Promise<T> {
  if (!cfg.apiToken) {
    throw new FlowAuthError('No FlowAuth API token saved yet', 400)
  }

  const res = await fetch(`${BASE}${path}`, {
    headers: {
      Authorization: `Bearer ${cfg.apiToken}`,
      Accept: 'application/json',
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(12_000),
  })

  const body = (await res.json().catch(() => ({}))) as {
    data?: T
    error?: string
    message?: string
  }

  if (!res.ok) {
    const msg =
      typeof body?.error === 'string'
        ? body.error
        : typeof body?.message === 'string'
          ? body.message
          : `FlowAuth returned ${res.status}`
    throw new FlowAuthError(msg, res.status)
  }

  return (body?.data ?? (body as unknown)) as T
}

export interface FlowAuthKey {
  id: number
  status: string
  effective_status: string
  tier: string
  note: string | null
  hwid_bound: boolean
  devices_linked: number
  max_devices: number
  duration: { state: string; remaining_ms: number | null; is_lifetime: boolean }
  created_at: number
  claimed_at: number | null
}

export interface FlowAuthKeyMeta {
  total: number
  active: number
  linked: number
  paused: number
  expired: number
  blacklisted: number
  revoked: number
  new24h: number
}

export const FLOWAUTH_API_BASE = BASE
