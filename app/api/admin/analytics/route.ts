import { adminRequest } from '@/lib/admin-auth'
import { AnalyticsReadError, summarizeAnalytics } from '@/lib/analytics'

import { r2ReadTextResult } from '@/lib/r2'
import { key, empty, report } from '@/lib/script-stats'
import { combine } from '@/lib/activity'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function authorized(req: Request) {
  return adminRequest(req)
}

export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const [summary, raw] = await Promise.all([summarizeAnalytics(), r2ReadTextResult(key)])
    if (raw.status === 'unavailable') throw new Error('Script metrics unavailable')
    const scripts = report(
      raw.status === 'found' ? JSON.parse(raw.value) : empty(),
      Date.parse(summary.generatedAt),
    )
    const activity = combine(summary, scripts)
    return Response.json({ ...summary, activity, scripts }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return Response.json(
      {
        error: 'Analytics unavailable',
        code: error instanceof AnalyticsReadError ? error.code : 'STORAGE_UNAVAILABLE',
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
