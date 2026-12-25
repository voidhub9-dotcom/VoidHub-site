import { adminRequest } from '@/lib/admin-auth'
import { loadShopOrders, loadShopProducts } from '@/lib/shop'
import { summarizeAnalytics } from '@/lib/analytics'
import { kvGet, KV_KEYS } from '@/lib/kv'
export async function GET(req: Request) {
  if (!adminRequest(req)) return new Response(null, { status: 401 })
  const [orders, products, stats, maintenance] = await Promise.all([
    loadShopOrders(),
    loadShopProducts(),
    summarizeAnalytics().catch(() => null),
    kvGet(KV_KEYS.MAINTENANCE),
  ])
  const active = products.filter((p) => p.active)
  const real = orders.filter((o) => !o.isTest)
  return Response.json(
    {
      sales: real.filter((o) => o.status === 'fulfilled').length,
      unfilled: real.filter((o) => o.status === 'paid_no_stock').length,
      low: active.filter((p) => p.keys.length <= 3).length,
      stock: active.reduce((sum, p) => sum + p.keys.length, 0),
      hits: stats?.today ?? null,
      maintenance: maintenance === 'true',
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
