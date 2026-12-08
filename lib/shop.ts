import { kvGet, kvSet, kvDel, KV_KEYS } from './kv'
import type { ShopEmailTemplate } from './shop-email-render'

export type { ShopEmailTemplate }

/**
 * Paid key shop — Stripe Checkout products with an admin-managed stock of
 * keys.
 * Stored as JSON blobs in KV, same pattern as `site-links.ts`.
 */

/**
 * The paid key shop is live: /shop lists products and Stripe Checkout is
 * enabled. Flip to false to switch the shop off (the public product list
 * goes empty and checkout refuses new orders; the Stripe webhook keeps
 * working so in-flight payments still get fulfilled).
 */
export const SHOP_ENABLED = true

export interface ShopProduct {
  id: string
  name: string
  description: string
  /** Price in the smallest currency unit (cents for USD) — your settlement currency */
  priceCents: number
  /** Lowercase ISO currency code, e.g. "usd" */
  currency: string
  /** e.g. "24 Hours", "30 Days", "Lifetime" */
  durationLabel: string
  imageUrl: string
  category: string
  active: boolean
  /** Unused key stock — one is popped per fulfilled order. Stock = keys.length */
  keys: string[]
  soldCount: number
  createdAt: string
  updatedAt: string
}

export type ShopOrderStatus = 'pending' | 'fulfilled' | 'paid_no_stock' | 'cancelled'

export interface ShopOrder {
  /** Stripe Checkout Session id */
  id: string
  productId: string
  productName: string
  /** How many keys this order is for. Defaults to 1 for pre-quantity orders. */
  quantity: number
  /** Amount charged in YOUR settlement currency (what you actually receive) — the FULL order total, not per-key */
  amountTotal: number
  currency: string
  /**
   * What the buyer actually paid, if Stripe Adaptive Pricing converted it to
   * their local currency at checkout (from the webhook's `presentment_details`).
   * Null when the buyer paid in your settlement currency, or Adaptive Pricing
   * isn't enabled on the Stripe account.
   */
  presentmentAmount: number | null
  presentmentCurrency: string | null
  customerEmail: string | null
  status: ShopOrderStatus
  /**
   * Keys reserved for this order. Populated at CHECKOUT CREATION time (not
   * webhook time) so two buyers can never be sold the same key — see
   * `reserveKeysForOrder`. `fulfilled` orders have already emailed these;
   * `pending` orders are holding them until payment confirms; `cancelled`
   * orders have released them back to stock and cleared this to null.
   */
  deliveredKeys: string[] | null
  /** Whether the key-delivery email (backup to the on-page reveal) was sent successfully. */
  emailSent: boolean
  /** True for admin-triggered test orders (no real payment, no stock consumed) — excluded from revenue/sales stats. */
  isTest?: boolean
  /** True when an admin manually fulfilled a stuck order (e.g. webhook never fired) instead of Stripe's webhook. */
  manuallyFulfilled?: boolean
  createdAt: string
  fulfilledAt: string | null
}

const MAX_ORDERS = 1000

/**
 * Normalizes a raw stored order into the current shape — backfills
 * `quantity` (didn't exist pre-quantity-feature) and `deliveredKeys` (was a
 * single `deliveredKey` string) so old records still render correctly
 * instead of breaking on the new fields.
 */
function normalizeOrder(raw: any): ShopOrder {
  return {
    id: raw.id,
    productId: raw.productId,
    productName: raw.productName,
    quantity: typeof raw.quantity === 'number' && raw.quantity > 0 ? raw.quantity : 1,
    amountTotal: raw.amountTotal,
    currency: raw.currency,
    presentmentAmount: raw.presentmentAmount ?? null,
    presentmentCurrency: raw.presentmentCurrency ?? null,
    customerEmail: raw.customerEmail ?? null,
    status: raw.status,
    deliveredKeys: Array.isArray(raw.deliveredKeys)
      ? raw.deliveredKeys
      : (typeof raw.deliveredKey === 'string' && raw.deliveredKey ? [raw.deliveredKey] : null),
    emailSent: !!raw.emailSent,
    isTest: !!raw.isTest,
    manuallyFulfilled: !!raw.manuallyFulfilled,
    createdAt: raw.createdAt,
    fulfilledAt: raw.fulfilledAt ?? null,
  }
}

interface ProductsBlob {
  /** Random token identifying the last writer — see `mutateProducts`. */
  rev: string
  products: ShopProduct[]
}

/**
 * Reads the product blob. Stored as `{ rev, products }` so concurrent writers
 * can detect that they clobbered each other; older data was a bare array and
 * is still accepted.
 */
async function readProductsBlob(): Promise<ProductsBlob> {
  try {
    const raw = await kvGet(KV_KEYS.SHOP_PRODUCTS)
    if (!raw) return { rev: '', products: [] }
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return { rev: '', products: parsed }
    if (Array.isArray(parsed?.products)) {
      return { rev: typeof parsed.rev === 'string' ? parsed.rev : '', products: parsed.products }
    }
    return { rev: '', products: [] }
  } catch {
    return { rev: '', products: [] }
  }
}

async function writeProductsBlob(products: ShopProduct[], rev: string): Promise<void> {
  await kvSet(KV_KEYS.SHOP_PRODUCTS, JSON.stringify({ rev, products }))
}

export async function loadShopProducts(): Promise<ShopProduct[]> {
  return (await readProductsBlob()).products
}

export async function saveShopProducts(products: ShopProduct[]): Promise<void> {
  await writeProductsBlob(products, crypto.randomUUID())
}

/**
 * Applies a change to the product list with optimistic concurrency control.
 *
 * R2 has no atomic increment or compare-and-swap across two keys, so the
 * whole list is written in one put together with a random revision token,
 * then read back. If the revision that comes back isn't ours, another
 * checkout landed in between and our change was applied to stale data, so we
 * re-read the fresh list and reapply. The last writer always wins the token,
 * which is what makes two simultaneous buys of the last key safe: the loser
 * re-reads, sees no stock left, and fails honestly instead of both buyers
 * being handed the same key.
 *
 * `mutator` must set `changed: false` when it made no edit, so read-only
 * callers never trigger a write. It is called again on every retry, so it
 * must be a pure function of the array it's given.
 */
async function mutateProducts<T>(
  mutator: (products: ShopProduct[]) => { changed: boolean; value: T },
): Promise<T> {
  let last: T | undefined
  for (let attempt = 0; attempt < 8; attempt++) {
    const blob = await readProductsBlob()
    const token = crypto.randomUUID()
    const { changed, value } = mutator(blob.products)
    last = value
    if (!changed) return value

    await writeProductsBlob(blob.products, token)
    const confirmed = await readProductsBlob()
    if (confirmed.rev === token) return value

    // Lost the race — back off a little so retries don't collide again.
    await new Promise(resolve => setTimeout(resolve, 20 + Math.random() * 60))
  }
  return last as T
}

/**
 * Public wrapper around the optimistic product mutation used by the admin
 * API, so an admin edit can't clobber a key a checkout just reserved (or be
 * clobbered by one).
 */
export async function updateShopProducts<T>(
  mutator: (products: ShopProduct[]) => { changed: boolean; value: T },
): Promise<T> {
  return mutateProducts(mutator)
}

function orderKvKey(id: string): string {
  return `${KV_KEYS.SHOP_ORDER_PREFIX}${id}`
}

/**
 * The order index — a single JSON array of orders, newest first. Kept for the
 * admin list and the dashboard. Writes to it are read-modify-write, so two
 * simultaneous checkouts can lose an entry; that is why every order is ALSO
 * stored on its own key (see `saveShopOrder`) and delivery reads the single
 * order first. A lost index entry then only hides the order from the admin
 * list, it never stops a paid order being fulfilled.
 */
export async function loadShopOrders(): Promise<ShopOrder[]> {
  try {
    const raw = await kvGet(KV_KEYS.SHOP_ORDERS)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.map(normalizeOrder) : []
  } catch {
    return []
  }
}

export async function saveShopOrders(orders: ShopOrder[]): Promise<void> {
  await kvSet(KV_KEYS.SHOP_ORDERS, JSON.stringify(orders.slice(0, MAX_ORDERS)))
}

/** Read one order by Stripe Checkout Session id — per-order key first, index as fallback for legacy orders. */
export async function loadShopOrder(id: string): Promise<ShopOrder | null> {
  try {
    const raw = await kvGet(orderKvKey(id))
    if (raw) return normalizeOrder(JSON.parse(raw))
  } catch {
    /* fall through to the index */
  }
  const orders = await loadShopOrders()
  return orders.find(o => o.id === id) ?? null
}

/** Write one order to its own key and upsert it into the index. */
export async function saveShopOrder(order: ShopOrder): Promise<void> {
  try {
    await kvSet(orderKvKey(order.id), JSON.stringify(order))
  } catch {
    /* the index write below is the fallback */
  }
  const orders = await loadShopOrders()
  const index = orders.findIndex(o => o.id === order.id)
  if (index === -1) orders.unshift(order)
  else orders[index] = order
  await saveShopOrders(orders)
}

export async function appendShopOrder(order: ShopOrder): Promise<void> {
  await saveShopOrder(order)
}

/**
 * Moves an order from a temporary reservation id to its final Stripe Session
 * id. Used because the order (and therefore the reserved keys) has to be
 * persisted BEFORE the Checkout Session exists — otherwise a fast webhook can
 * arrive while the keys are only in memory, and fulfilment would have to
 * guess and pop a second set out of stock.
 */
export async function renameShopOrder(fromId: string, order: ShopOrder): Promise<void> {
  try {
    await kvDel(orderKvKey(fromId))
  } catch {
    /* leaving the stale reservation behind is harmless */
  }
  const orders = (await loadShopOrders()).filter(o => o.id !== fromId)
  const index = orders.findIndex(o => o.id === order.id)
  if (index === -1) orders.unshift(order)
  else orders[index] = order
  await saveShopOrders(orders)
  try {
    await kvSet(orderKvKey(order.id), JSON.stringify(order))
  } catch {
    /* index copy above still serves the order */
  }
}

export async function deleteShopOrder(id: string): Promise<void> {
  try {
    await kvDel(orderKvKey(id))
  } catch {
    /* index removal below still hides it */
  }
  const orders = await loadShopOrders()
  await saveShopOrders(orders.filter(o => o.id !== id))
}

export async function updateShopOrder(
  id: string,
  updates: Partial<ShopOrder>,
): Promise<ShopOrder | null> {
  const order = await loadShopOrder(id)
  if (!order) return null
  const next = { ...order, ...updates }
  await saveShopOrder(next)
  return next
}

/**
 * Atomically reserves `quantity` keys for a brand-new order — call this
 * during checkout SESSION/INVOICE CREATION, not in the webhook. This is
 * what actually prevents overselling: two buyers checking out for the same
 * scarce product can no longer both pass a "is there enough stock" check
 * and then both get told by their webhook that stock is there. Whoever
 * calls this first takes the keys out of the pool immediately; the second
 * caller sees the now-smaller pool and fails honestly at checkout time
 * instead of after being charged.
 *
 * Returns the reserved keys, or null if there isn't enough stock — caller
 * should refuse to create the checkout session/invoice in that case.
 */
export async function reserveKeysForOrder(productId: string, quantity: number): Promise<string[] | null> {
  return mutateProducts(products => {
    const productIndex = products.findIndex(p => p.id === productId)
    if (productIndex === -1) return { changed: false, value: null }

    const product = products[productIndex]
    if (!product.active || product.keys.length < quantity) return { changed: false, value: null }

    const reserved = product.keys.slice(0, quantity)
    products[productIndex] = {
      ...product,
      keys: product.keys.slice(quantity),
      updatedAt: new Date().toISOString(),
    }
    return { changed: true, value: reserved }
  })
}

/**
 * Releases previously-reserved keys back to a product's stock — call this
 * when a pending order's payment expires, fails, or is cancelled, so
 * abandoned checkouts don't permanently shrink the stock pool. Safe to call
 * even if the product was deleted in the meantime (silently no-ops).
 */
export async function releaseReservedKeys(productId: string, keys: string[]): Promise<void> {
  if (keys.length === 0) return
  await mutateProducts(products => {
    const productIndex = products.findIndex(p => p.id === productId)
    if (productIndex === -1) return { changed: false, value: undefined }

    const product = products[productIndex]
    // Never re-add a key that's already back in stock — release can be
    // retried after a partial failure, and duplicates would let the same key
    // be sold twice.
    const existing = new Set(product.keys)
    const returning = keys.filter(k => !existing.has(k))
    if (returning.length === 0) return { changed: false, value: undefined }

    products[productIndex] = {
      ...product,
      keys: [...returning, ...product.keys],
      updatedAt: new Date().toISOString(),
    }
    return { changed: true, value: undefined }
  })
}

/**
 * Admin-editable copy for the key-delivery email (lib/email.ts). The overall
 * HTML shell (logo header, key box, gradient accent) stays fixed — only the
 * text is editable, same pattern as the free key-page's title/subtitle/
 * instructions/footer. Supports {product}, {duration}, {key}, {orderId}
 * placeholders, substituted at send time. Type lives in
 * shop-email-render.ts so it can be imported client-side too.
 */
export const DEFAULT_SHOP_EMAIL_TEMPLATE: ShopEmailTemplate = {
  subject: 'Your VoidHub key is ready — {product}',
  heading: 'Your key is ready',
  introText: "Keep this key private and save it somewhere safe. You'll need it to use VoidHub.",
  footerNote: "You received this because a VoidHub key was purchased. If this wasn't you, you can safely ignore this email.",
}

export async function loadShopEmailTemplate(): Promise<ShopEmailTemplate> {
  try {
    const raw = await kvGet(KV_KEYS.SHOP_EMAIL_TEMPLATE)
    if (!raw) return DEFAULT_SHOP_EMAIL_TEMPLATE
    const parsed = JSON.parse(raw)
    return { ...DEFAULT_SHOP_EMAIL_TEMPLATE, ...parsed }
  } catch {
    return DEFAULT_SHOP_EMAIL_TEMPLATE
  }
}

export async function saveShopEmailTemplate(template: ShopEmailTemplate): Promise<void> {
  await kvSet(KV_KEYS.SHOP_EMAIL_TEMPLATE, JSON.stringify(template))
}
