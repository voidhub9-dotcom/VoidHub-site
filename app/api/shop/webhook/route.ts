import Stripe from 'stripe'
import { loadShopOrder, saveShopOrder, releaseReservedKeys } from '@/lib/shop'
import { stripeClient, stripeConfigured } from '@/lib/stripe'
import { fulfillCheckoutSession } from '@/lib/shop-fulfill'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  if (!stripeConfigured) {
    return Response.json({ error: 'Stripe is not configured' }, { status: 503 })
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret) {
    return Response.json({ error: 'Webhook secret is not configured' }, { status: 503 })
  }

  const signature = req.headers.get('stripe-signature')
  const rawBody = await req.text()

  let event: Stripe.Event
  try {
    const stripe = stripeClient()!
    event = stripe.webhooks.constructEvent(rawBody, signature || '', webhookSecret)
  } catch (err: any) {
    console.error('[shop webhook] signature verification failed:', err?.message)
    return Response.json({ error: 'Invalid signature' }, { status: 400 })
  }

  // `checkout.session.expired` fires ~24h after an unpaid session is
  // created (Stripe's default expiry) — release its reserved keys back to
  // stock so an abandoned cart doesn't permanently shrink inventory.
  // Requires this event type to be enabled on the webhook endpoint in the
  // Stripe Dashboard alongside checkout.session.completed.
  if (event.type === 'checkout.session.expired') {
    const session = event.data.object as Stripe.Checkout.Session
    try {
      let order = await loadShopOrder(session.id)
      // Fallback for a session whose order never got re-keyed from its
      // reservation id (crash mid-checkout) — otherwise its keys would stay
      // reserved forever.
      if (!order) {
        const reservationId =
          typeof session.metadata?.reservationId === 'string' ? session.metadata.reservationId : ''
        if (reservationId) order = await loadShopOrder(reservationId)
      }
      if (order && order.status === 'pending') {
        if (order.deliveredKeys?.length) {
          await releaseReservedKeys(order.productId, order.deliveredKeys)
        }
        await saveShopOrder({ ...order, status: 'cancelled', deliveredKeys: null })
      }
    } catch (error) {
      console.error('[shop webhook] expiry release error:', error)
    }
    return Response.json({ received: true })
  }

  if (event.type !== 'checkout.session.completed') {
    return Response.json({ received: true })
  }

  const session = event.data.object as Stripe.Checkout.Session

  try {
    const order = await fulfillCheckoutSession(session)
    if (!order) {
      // Paid but nothing to deliver (unknown product, or not actually paid).
      // Still return 200 so Stripe stops retrying a case a retry can't fix.
      console.error('[shop webhook] session not fulfilled', session.id, session.payment_status)
    }
    return Response.json({ received: true })
  } catch (error: any) {
    console.error('[shop webhook] fulfillment error:', error)
    // 500 so Stripe retries — delivery is idempotent, a retry is safe.
    return Response.json({ error: 'Fulfillment failed' }, { status: 500 })
  }
}
