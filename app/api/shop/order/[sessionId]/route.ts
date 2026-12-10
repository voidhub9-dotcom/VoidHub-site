import { loadShopOrder, saveShopOrder, releaseReservedKeys } from '@/lib/shop'
import { stripeClient, stripeConfigured } from '@/lib/stripe'
import { fulfillCheckoutSession } from '@/lib/shop-fulfill'

export const dynamic = 'force-dynamic'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const { sessionId } = await params
  let order = await loadShopOrder(sessionId)

  // Self-healing delivery: the success page polls this endpoint, so if the
  // webhook never arrived (wrong secret, endpoint removed, event lost) we ask
  // Stripe directly whether the session is paid and deliver from here. The
  // buyer gets their key instead of staring at "confirming payment" forever.
  if ((!order || order.status === 'pending') && stripeConfigured && sessionId.startsWith('cs_')) {
    try {
      const stripe = stripeClient()!
      const session = await stripe.checkout.sessions.retrieve(sessionId)

      if (session.payment_status === 'paid') {
        order = (await fulfillCheckoutSession(session)) ?? order
      } else if (session.status === 'expired' && order?.status === 'pending') {
        // Abandoned checkout — give the reserved keys back to stock.
        if (order.deliveredKeys?.length) {
          await releaseReservedKeys(order.productId, order.deliveredKeys)
        }
        order = { ...order, status: 'cancelled', deliveredKeys: null }
        await saveShopOrder(order)
      }
    } catch (error: any) {
      // A Stripe hiccup must not break the success page — fall back to
      // whatever the order record says.
      console.error('[shop order] reconcile failed:', error?.message || error)
    }
  }

  if (!order) {
    return Response.json({ error: 'Order not found' }, { status: 404 })
  }

  return Response.json({
    status: order.status,
    productName: order.productName,
    quantity: order.quantity,
    deliveredKeys: order.deliveredKeys,
    emailSent: order.emailSent,
  })
}
