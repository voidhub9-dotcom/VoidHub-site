import { kvGet, KV_KEYS, discordLink } from '@/lib/kv'
export async function GET() {
  const url = discordLink(await kvGet(KV_KEYS.DISCORD))
  const code = /^https:\/\/(?:discord\.gg\/|(?:www\.)?discord\.com\/invite\/)([\w-]+)\/?(?:\?.*)?$/i.exec(
    url,
  )?.[1]
  if (!code) return Response.json({})
  try {
    const r = await fetch('https://discord.com/api/v10/invites/' + code + '?with_counts=true', {
      signal: AbortSignal.timeout(2500),
      next: { revalidate: 300 },
    })
    if (r.ok) {
      const d = await r.json()
      return Response.json({ url, online: d.approximate_presence_count, members: d.approximate_member_count })
    }
  } catch {}
  return Response.json({ url })
}
