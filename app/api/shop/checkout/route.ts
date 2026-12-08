import {
  SHOP_ENABLED,
  loadShopProducts,
  saveShopOrder,
  renameShopOrder,
  deleteShopOrder,
  releaseReservedKeys,
  reserveKeysForOrder,
  type ShopOrder,
} from '@/lib/shop'
import { stripeClient, stripeConfigured } from '@/lib/stripe'

export const dynamic = 'force-dynamic'

/** How long an unpaid Checkout Session may hold reserved keys. */
const SESSION_TTL_SECONDS = 30 * 60

export async function POST(req: Request) {
  if (!SHOP_ENABLED) {
    return Response.json({ error: 'The shop is closed.' }, { status: 410 })
  }
  if (!stripeConfigured) {
    return Response.json(
      { error: 'The shop is not accepting card payments yet — Stripe is not configured.' },
      { status: 503 },
    )
  }

  const body = await req.json().catch(() => ({}))
  const productId = String(body.productId || '')
  const email = typeof body.email === 'string' && body.email.trim() ? body.email.trim() : undefined
  const quantity = Math.max(1, Math.min(10, Math.floor(Number(body.quantity)) || 1))

  if (!productId) {
    return Response.json({ error: 'Product ID required' }, { status: 400 })
  }

  const products = await loadShopProducts()
  const product = products.find(p => p.id === productId)

  if (!product || !product.active) {
    return Response.json({ error: 'Product not found' }, { status: 404 })
  }
  if (product.keys.length < 1) {
    return Response.json({ error: 'This product is sold out' }, { status: 409 })
  }
  if (product.keys.length < quantity) {
    return Response.json({ error: `Only ${product.keys.length} left in stock` }, { status: 409 })
  }

  // Reserve the keys NOW, atomically — not when the webhook later confirms
  // payment. This is what stops two buyers checking out for the last few
  // keys from both being told "yes, stock's here" and then one of them
  // getting shorted after paying. Whoever reserves first wins; the loser sees
  // a smaller pool and fails honestly before paying. The reservation itself
  // is race-safe (see `mutateProducts`), not just this pre-check.
  const reservedKeys = await reserveKeysForOrder(product.id, quantity)
  if (!reservedKeys) {
    return Response.json(
      { error: 'Someone just bought the last of this stock — refresh and try again' },
      { status: 409 },
    )
  }

  // Persist the order BEFORE creating the Session. The webhook can be
  // delivered within milliseconds of the buyer paying, and if the order (and
  // the keys it holds) only existed in this request's memory at that moment,
  // fulfilment would find nothing, guess, and pop a second set out of stock.
  // The temporary id is passed to Stripe as `metadata.reservationId` so
  // fulfilment can always find it.
  const reservationId = `res_${crypto.randomUUID()}`
  const now = new Date().toISOString()
  const order: ShopOrder = {
    id: reservationId,
    productId: product.id,
    productName: product.name,
    quantity,
    amountTotal: product.priceCents * quantity,
    currency: product.currency,
    presentmentAmount: null,
    presentmentCurrency: null,
    customerEmail: email || null,
    status: 'pending',
    deliveredKeys: reservedKeys,
    emailSent: false,
    createdAt: now,
    fulfilledAt: null,
  }
  await saveShopOrder(order)

  const stripe = stripeClient()!
  const origin =
    process.env.NEXT_PUBLIC_SITE_URL ||
    req.headers.get('origin') ||
    new URL(req.url).origin

  let session
  try {
    session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      customer_email: email,
      line_items: [
        {
          quantity,
          price_data: {
            currency: product.currency,
            unit_amount: product.priceCents,
            product_data: {
              name: product.name,
              description: product.description || undefined,
            },
          },
        },
      ],
      metadata: {
        productId: product.id,
        quantity: String(quantity),
        reservationId,
      },
      // Short expiry: abandoned carts hold real stock, so release it quickly
      // rather than Stripe's 24h default. Stripe then fires
      // checkout.session.expired, which puts the keys back.
      expires_at: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
      success_url: `${origin}/shop/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/shop/cancel`,
    })
  } catch (stripeError: any) {
    // Session creation failed after we already took the keys out of the
    // pool and wrote a reservation — undo both before bubbling up.
    await releaseReservedKeys(product.id, reservedKeys)
    await deleteShopOrder(reservationId)
    console.error('[shop checkout] session creation failed:', stripeError?.message || stripeError)
    return Response.json(
      { error: 'Could not start checkout — please try again.' },
      { status: 502 },
    )
  }

  if (!session.url) {
    await releaseReservedKeys(product.id, reservedKeys)
    await deleteShopOrder(reservationId)
    return Response.json({ error: 'Stripe did not return a checkout link' }, { status: 502 })
  }

  // Re-key the order to the Session id now that it exists.
  await renameShopOrder(reservationId, { ...order, id: session.id })

  return Response.json({ url: session.url })
}
