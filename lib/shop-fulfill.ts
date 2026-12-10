import type Stripe from 'stripe'
import {
  loadShopOrder,
  saveShopOrder,
  loadShopProducts,
  saveShopProducts,
  renameShopOrder,
  type ShopOrder,
} from './shop'
import { sendKeyDeliveryEmail } from './email'

/**
 * Turns a PAID Stripe Checkout Session into a delivered order.
 *
 * Shared by the Stripe webhook and by the success-page reconciliation path,
 * so a buyer still gets their key when the webhook is misconfigured, late,
 * retried, or never arrives at all. Safe to call repeatedly: an order that
 * is already fulfilled/cancelled is returned untouched.
 *
 * Returns null when there is nothing to deliver — the session isn't paid, or
 * it's an orphan session whose product no longer exists.
 */
export async function fulfillCheckoutSession(
  session: Stripe.Checkout.Session,
): Promise<ShopOrder | null> {
  // Card payments must be `paid`. `unpaid` (async methods) and `no_payment_required`
  // are left alone so we never hand keys out before the money lands.
  if (session.payment_status !== 'paid') return null

  const presentment = (session as unknown as {
    presentment_details?: { presentment_amount?: number; presentment_currency?: string }
  }).presentment_details

  let order = await loadShopOrder(session.id)
  let products = await loadShopProducts()
  let product = order ? products.find(p => p.id === (order as ShopOrder).productId) : undefined

  // The order is written under a temporary reservation id before the Session
  // exists, then re-keyed. If this runs in the gap between the two (or the
  // re-key failed), adopt the reservation instead of rebuilding from Stripe
  // metadata — rebuilding would pop a second set of keys out of stock while
  // the first set sits reserved and unseen.
  if (!order) {
    const reservationId =
      typeof session.metadata?.reservationId === 'string' ? session.metadata.reservationId : ''
    if (reservationId) {
      const reserved = await loadShopOrder(reservationId)
      if (reserved) {
        order = { ...reserved, id: session.id }
        await renameShopOrder(reservationId, order)
        product = products.find(p => p.id === order!.productId)
        console.warn('[shop fulfill] adopted reservation for', session.id)
      }
    }
  }

  // Orphan session — the order record never made it into storage (storage
  // hiccup, list truncation, or a checkout created before this order was
  // tracked). Rebuild it from Stripe's own metadata so the customer still
  // gets keys instead of a 404 on the success page.
  if (!order) {
    const productId = typeof session.metadata?.productId === 'string' ? session.metadata.productId : ''
    const quantity = Math.max(1, Math.min(10, Number(session.metadata?.quantity) || 1))
    product = products.find(p => p.id === productId)
    if (!product) {
      console.error('[shop fulfill] paid session with unknown product', session.id, productId)
      return null
    }

    const qty = Math.min(quantity, product.keys.length)
    const keys = qty > 0 ? product.keys.slice(0, qty) : null
    if (keys) {
      const productIndex = products.findIndex(p => p.id === product!.id)
      products[productIndex] = {
        ...product,
        keys: product.keys.slice(qty),
        updatedAt: new Date().toISOString(),
      }
      await saveShopProducts(products)
    }

    order = {
      id: session.id,
      productId,
      productName: product.name,
      quantity,
      amountTotal: session.amount_total ?? product.priceCents * quantity,
      currency: (session.currency || product.currency || 'usd').toLowerCase(),
      presentmentAmount: presentment?.presentment_amount ?? null,
      presentmentCurrency: presentment?.presentment_currency ?? null,
      customerEmail: session.customer_details?.email ?? null,
      status: 'pending',
      deliveredKeys: keys,
      emailSent: false,
      createdAt: new Date(Date.now()).toISOString(),
      fulfilledAt: null,
    }
  }

  // Idempotency — never deliver twice on webhook retries or a second page load.
  if (order.status !== 'pending') return order

  let deliveredKeys = order.deliveredKeys

  // Legacy fallback: orders created before keys were reserved at checkout.
  if (!deliveredKeys?.length && product) {
    const requestedQty = order.quantity || 1
    const qty = Math.min(requestedQty, product.keys.length)
    deliveredKeys = qty > 0 ? product.keys.slice(0, qty) : null
    if (deliveredKeys) {
      const productIndex = products.findIndex(p => p.id === product!.id)
      products[productIndex] = {
        ...product,
        keys: product.keys.slice(qty),
        updatedAt: new Date().toISOString(),
      }
      await saveShopProducts(products)
    }
  }

  const recipientEmail = order.customerEmail || session.customer_details?.email || null

  let emailSent = false
  if (deliveredKeys?.length && recipientEmail && product) {
    const emailResult = await sendKeyDeliveryEmail({
      to: recipientEmail,
      productName: product.name,
      durationLabel: product.durationLabel,
      keyValues: deliveredKeys,
      orderId: session.id,
    })
    emailSent = emailResult.ok
  }

  // Bump soldCount against FRESH stock so a concurrent admin edit isn't
  // clobbered by this write.
  if (product && deliveredKeys?.length) {
    const fresh = await loadShopProducts()
    const index = fresh.findIndex(p => p.id === product!.id)
    if (index !== -1) {
      fresh[index] = {
        ...fresh[index],
        soldCount: fresh[index].soldCount + deliveredKeys.length,
        updatedAt: new Date().toISOString(),
      }
      await saveShopProducts(fresh)
    }
  }

  order = {
    ...order,
    customerEmail: recipientEmail,
    status: deliveredKeys?.length ? 'fulfilled' : 'paid_no_stock',
    deliveredKeys,
    emailSent,
    presentmentAmount: presentment?.presentment_amount ?? order.presentmentAmount,
    presentmentCurrency: presentment?.presentment_currency ?? order.presentmentCurrency,
    fulfilledAt: deliveredKeys?.length ? new Date().toISOString() : null,
  }
  await saveShopOrder(order)

  return order
}
