import { content } from '@/lib/content'
import { kvReadResult, KV_KEYS } from '@/lib/kv'
export async function GET() {
  const data = await kvReadResult(KV_KEYS.CONTENT)
  if (data.status === 'unavailable') return new Response(null, { status: 503 })
  return Response.json(content(data.status === 'found' ? data.value : null), {
    headers: { 'Cache-Control': 'no-store' },
  })
}
