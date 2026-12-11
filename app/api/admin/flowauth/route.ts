import { isAdminKey } from '@/lib/admin-auth'
import {
  loadFlowAuth,
  saveFlowAuth,
  flowAuthGet,
  FlowAuthError,
  type FlowAuthConfig,
  type FlowAuthKey,
  type FlowAuthKeyMeta,
} from '@/lib/flowauth'

export const dynamic = 'force-dynamic'

function authorized(req: Request) {
  return isAdminKey(req.headers.get('x-admin-key'))
}

/** Shape returned to the admin UI — secrets never leave the server. */
function publicConfig(cfg: FlowAuthConfig) {
  return {
    enabled: cfg.enabled,
    projectId: cfg.projectId,
    projectName: cfg.projectName,
    loaderUrl: cfg.loaderUrl,
    hasToken: Boolean(cfg.apiToken),
  }
}

interface ProjectSummary {
  id: number
  name: string
  loader_path?: string
  keyless_enabled?: boolean
  version?: number
  updated_at?: number
}

export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const cfg = await loadFlowAuth()
  const payload: {
    config: ReturnType<typeof publicConfig>
    project: ProjectSummary | null
    metrics: FlowAuthKeyMeta | null
    keys: FlowAuthKey[]
    error: string | null
  } = {
    config: publicConfig(cfg),
    project: null,
    metrics: null,
    keys: [],
    error: null,
  }

  if (!cfg.apiToken) {
    payload.error = 'Add a FlowAuth account API token to load live project data.'
    return Response.json(payload, { headers: { 'Cache-Control': 'no-store' } })
  }

  try {
    const [project, keyData] = await Promise.all([
      flowAuthGet<ProjectSummary>(cfg, `/v1/projects/${cfg.projectId}`),
      flowAuthGet<{ rows: FlowAuthKey[]; total: number; metrics: FlowAuthKeyMeta }>(
        cfg,
        `/v1/projects/${cfg.projectId}/keys?meta=1&limit=12`,
      ),
    ])
    payload.project = project
    payload.keys = Array.isArray(keyData?.rows) ? keyData.rows : []
    payload.metrics = keyData?.metrics ?? null
  } catch (err) {
    if (err instanceof FlowAuthError) {
      payload.error = err.status === 401 || err.status === 403
        ? 'FlowAuth rejected the saved API token — check it in your FlowAuth dashboard.'
        : err.message
    } else {
      payload.error = err instanceof Error ? err.message : 'Could not reach FlowAuth'
    }
  }

  return Response.json(payload, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(req: Request) {
  if (!authorized(req)) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const patch: Partial<FlowAuthConfig> = {}

  if (typeof body.enabled === 'boolean') patch.enabled = body.enabled

  if (body.projectId !== undefined) {
    const id = Number(body.projectId)
    if (!Number.isFinite(id) || id <= 0) {
      return Response.json({ error: 'Project ID must be a positive number' }, { status: 400 })
    }
    patch.projectId = Math.floor(id)
  }

  if (body.projectName !== undefined) patch.projectName = String(body.projectName).slice(0, 80)

  if (body.loaderUrl !== undefined) {
    const url = String(body.loaderUrl).trim().slice(0, 500)
    if (url && !/^https:\/\/flowauth\.net\/v1\/loaders\//.test(url)) {
      return Response.json(
        { error: 'Loader URL must start with https://flowauth.net/v1/loaders/' },
        { status: 400 },
      )
    }
    patch.loaderUrl = url
  }

  // Only overwrite the token when a real value is supplied — the admin UI
  // sends an empty string when the field was left untouched.
  if (typeof body.apiToken === 'string' && body.apiToken.trim()) {
    patch.apiToken = body.apiToken.trim().slice(0, 300)
  }

  if (Object.keys(patch).length === 0) {
    return Response.json({ error: 'Nothing to save' }, { status: 400 })
  }

  const saved = await saveFlowAuth(patch)
  return Response.json({ success: true, config: publicConfig(saved) })
}
