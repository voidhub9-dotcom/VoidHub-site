import { adminRequest } from '@/lib/admin-auth'
import { history, restore } from '@/lib/history'
export async function GET(req: Request) {
  if (!adminRequest(req)) return new Response(null, { status: 401 })
  return Response.json(await history(), { headers: { 'Cache-Control': 'no-store' } })
}
export async function POST(req: Request) {
  if (!adminRequest(req)) return new Response(null, { status: 401 })
  const ok = await restore((await req.json()).id)
  return Response.json({ ok }, { status: ok ? 200 : 409 })
}
