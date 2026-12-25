import { adminRequest } from '@/lib/admin-auth'
import { content } from '@/lib/content'
import { kvSet, KV_KEYS } from '@/lib/kv'
export async function POST(req: Request) {
  if (!adminRequest(req)) return new Response(null, { status: 401 })
  const data = content(await req.text())
  const ok = await kvSet(KV_KEYS.CONTENT, JSON.stringify(data))
  return Response.json(data, { status: ok ? 200 : 503 })
}
