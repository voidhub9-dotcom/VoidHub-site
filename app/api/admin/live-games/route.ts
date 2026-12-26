import { adminRequest } from '@/lib/admin-auth'

async function rows(url: string) {
  try {
    const res = await fetch(url, { next: { revalidate: 900 }, signal: AbortSignal.timeout(4500) })
    if (!res.ok) return []
    const body = await res.json()
    return Array.isArray(body.data) ? body.data : []
  } catch {
    return []
  }
}
export async function GET(req: Request) {
  if (!adminRequest(req)) return new Response(null, { status: 401 })
  const ids = new URL(req.url).searchParams.get('ids')?.split(',') || []
  if (!ids.length || ids.length > 50 || ids.some((id) => !/^\d{1,16}$/.test(id)))
    return new Response(null, { status: 400 })
  const list = ids.join(',')
  const [games, icons] = await Promise.all([
    rows('https://games.roblox.com/v1/games?universeIds=' + list),
    rows(
      'https://thumbnails.roblox.com/v1/games/icons?universeIds=' +
        list +
        '&returnPolicy=PlaceHolder&size=150x150&format=Png&isCircular=false',
    ),
  ])
  const out: Record<string, { name?: string; icon?: string }> = {}
  for (const game of games)
    if (ids.includes(String(game.id)) && typeof game.name === 'string') out[game.id] = { name: game.name }
  for (const item of icons) {
    if (
      ids.includes(String(item.targetId)) &&
      item.state === 'Completed' &&
      /^https:\/\/[a-z0-9.-]+\.rbxcdn\.com\//i.test(item.imageUrl)
    ) {
      out[item.targetId] = { ...out[item.targetId], icon: item.imageUrl }
    }
  }
  return Response.json(out, { headers: { 'Cache-Control': 'private,max-age=300' } })
}
