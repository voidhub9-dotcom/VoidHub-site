import { isAdminKey } from '@/lib/admin-auth'
import {
  loadShopOrders,
  saveShopOrders,
  loadShopOrder,
  saveShopOrder,
  loadShopProducts,
  updateShopProducts,
} from '@/lib/shop'
import { sendKeyDeliveryEmail } from '@/lib/email'

export const dynamic = 'force-dynamic'

function authorized(req: Request) {
  const key = req.headers.get('x-admin-key')
  return isAdminKey(key)
}

export async function GET(req: Request) {
  if (!authorized(req)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  return Response.json(await loadShopOrders(), {
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Pragma': 'no-cache',
    },
  })
}

/**
 * POST — manually fulfill an order that never got fulfilled automatically
 * (e.g. the Stripe webhook secret was wrong, or the webhook never fired).
 * The customer already paid; this delivers the keys exactly like the
 * webhook would, then marks the order `manuallyFulfilled` so it's clear it
 * didn't go through the automatic webhook path.
 *
 * Since checkout now reserves keys onto the order at CREATION time
 * (reserveKeysForOrder — see checkout/route.ts), a normal pending order
 * already has its keys sitting in `order.deliveredKeys` and this just
 * confirms + emails them — it does NOT pop anything further from the
 * product's stock pool. Only legacy orders created before that reservation
 * existed (deliveredKeys empty) fall back to popping from current stock.
 */
export async function POST(req: Request) {
  if (!authorized(req)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const id = typeof (body as any)?.id === 'string' ? (body as any).id : ''
  if (!id) {
    return Response.json({ error: 'Order id required' }, { status: 400 })
  }

  const order = await loadShopOrder(id)
  if (!order) {
    return Response.json({ error: 'Order not found' }, { status: 404 })
  }

  if (order.status === 'fulfilled') {
    return Response.json({ error: 'This order is already fulfilled' }, { status: 409 })
  }

  const products = await loadShopProducts()
  const product = products.find(p => p.id === order.productId)
  if (!product) {
    return Response.json({ error: 'The product for this order no longer exists' }, { status: 404 })
  }

  // Normal path — keys already reserved on this order at checkout time.
  let deliveredKeys: string[] | null = order.deliveredKeys

  if (!deliveredKeys?.length) {
    // Legacy fallback — order predates reservation, pop from current stock.
    // Done through the race-safe mutation so a concurrent checkout can't
    // hand the same key to two people.
    const popped = await updateShopProducts(list => {
      const index = list.findIndex(p => p.id === order.productId)
      if (index === -1) return { changed: false, value: null }
      const qty = Math.min(order.quantity, list[index].keys.length)
      if (qty < 1) return { changed: false, value: null }
      const keys = list[index].keys.slice(0, qty)
      list[index] = {
        ...list[index],
        keys: list[index].keys.slice(qty),
        updatedAt: new Date().toISOString(),
      }
      return { changed: true, value: keys }
    })

    if (!popped) {
      return Response.json({ error: 'No stock left to deliver — add more keys to this product first' }, { status: 409 })
    }
    deliveredKeys = popped
  }

  await updateShopProducts(list => {
    const index = list.findIndex(p => p.id === order.productId)
    if (index === -1) return { changed: false, value: undefined }
    list[index] = {
      ...list[index],
      soldCount: list[index].soldCount + deliveredKeys!.length,
      updatedAt: new Date().toISOString(),
    }
    return { changed: true, value: undefined }
  })

  let emailSent = false
  let emailError: string | undefined
  if (order.customerEmail && deliveredKeys?.length) {
    const emailResult = await sendKeyDeliveryEmail({
      to: order.customerEmail,
      productName: order.productName,
      durationLabel: product.durationLabel,
      keyValues: deliveredKeys,
      orderId: order.id,
    })
    emailSent = emailResult.ok
    emailError = emailResult.error
  }

  await saveShopOrder({
    ...order,
    status: 'fulfilled',
    deliveredKeys,
    emailSent,
    manuallyFulfilled: true,
    fulfilledAt: new Date().toISOString(),
  })

  return Response.json({
    success: true,
    deliveredKeys,
    partial: deliveredKeys.length < order.quantity,
    emailSent,
    emailError,
  })
}

/** DELETE — remove one or more orders by id, e.g. clearing out test orders. */
export async function DELETE(req: Request) {
  if (!authorized(req)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const ids = Array.isArray((body as any)?.ids) ? (body as any).ids.filter((id: unknown) => typeof id === 'string') : []
  if (ids.length === 0) {
    return Response.json({ error: 'No order ids provided' }, { status: 400 })
  }

  const idSet = new Set(ids)
  const orders = await loadShopOrders()
  const remaining = orders.filter(o => !idSet.has(o.id))
  const deletedCount = orders.length - remaining.length
  await saveShopOrders(remaining)

  return Response.json({ success: true, deletedCount })
}
