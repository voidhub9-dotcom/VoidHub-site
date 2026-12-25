import { adminRequest } from '@/lib/admin-auth'
import { AnalyticsReadError, summarizeAnalytics } from '@/lib/analytics'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function authorized(req: Request) {
  return adminRequest(req)
}

export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const summary = await summarizeAnalytics()
    return Response.json(summary, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return Response.json({
      error: 'Analytics unavailable',
      code: error instanceof AnalyticsReadError ? error.code : 'STORAGE_UNAVAILABLE',
    }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
