import { adminRequest } from '@/lib/admin-auth'
import { kvGet, kvSet, KV_KEYS, discordLink, type SiteConfig } from '@/lib/kv'
import { loadLinks, DEFAULT_LINKS, type SiteLinks } from '@/lib/site-links'
import { getConfig, setConfig } from '@/lib/config'

const CONFIG_FIELDS: (keyof SiteConfig)[] = [
  'discordClientId',
  'discordClientSecret',
  'discordBotToken',
  'discordGuildId',
  'discordVerifiedRoleId',
]

function authorized(req: Request) {
  return adminRequest(req)
}

export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const [discord, tagline, maintenance, links, config] = await Promise.all([
    kvGet(KV_KEYS.DISCORD),
    kvGet(KV_KEYS.TAGLINE),
    kvGet(KV_KEYS.MAINTENANCE),
    loadLinks(),
    getConfig(),
  ])

  // Only mask actual secrets — client ID, guild ID, and role ID are non-sensitive
  // and must be returned as plaintext so the UI can generate OAuth URLs.
  const SECRET_FIELDS = new Set<keyof SiteConfig>(['discordClientSecret', 'discordBotToken'])
  const safeConfig: Record<string, string> = {}
  for (const f of CONFIG_FIELDS) {
    const val = (config as Record<string, string | undefined>)[f]
    safeConfig[f] = SECRET_FIELDS.has(f) ? (val ? '••••••••' : '') : (val || '')
  }

  return Response.json({
    discord: discordLink(discord),
    tagline: tagline || 'Free. Powerful. No Limits.',
    maintenance: maintenance === 'true',
    links,
    config: safeConfig,
  })
}

export async function POST(req: Request) {
  if (!authorized(req)) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()

  if (body.discord !== undefined) if (!await kvSet(KV_KEYS.DISCORD, body.discord)) return Response.json({error:'Could not save settings'},{status:503})
  if (body.tagline !== undefined) if (!await kvSet(KV_KEYS.TAGLINE, body.tagline)) return Response.json({error:'Could not save settings'},{status:503})
  if (body.maintenance !== undefined) if (!await kvSet(KV_KEYS.MAINTENANCE, String(body.maintenance))) return Response.json({error:'Could not save settings'},{status:503})

  if (body.links !== undefined && typeof body.links === 'object') {
    const current = await loadLinks()
    const merged: SiteLinks = { ...current }
    for (const k of Object.keys(DEFAULT_LINKS) as (keyof SiteLinks)[]) {
      if (body.links[k] !== undefined) merged[k] = String(body.links[k]).slice(0, 300)
    }
    if (!await kvSet(KV_KEYS.SITE_LINKS, JSON.stringify(merged))) return Response.json({error:'Could not save settings'},{status:503})
  }

  if (body.config !== undefined && typeof body.config === 'object') {
    const patch: Partial<SiteConfig> = {}
    for (const f of CONFIG_FIELDS) {
      const v = body.config[f]
      if (typeof v === 'string' && v !== '••••••••') {
        patch[f] = v  // empty string clears the field (setConfig strips empty strings)
      }
    }
    await setConfig(patch)
  }

  return Response.json({ success: true })
}
