import { isAdminKey } from '@/lib/admin-auth'
import { loadShopProducts, updateShopProducts, type ShopProduct } from '@/lib/shop'

export const dynamic = 'force-dynamic'

function authorized(req: Request) {
  const key = req.headers.get('x-admin-key')
  return isAdminKey(key)
}

export async function GET(req: Request) {
  try {
    if (!authorized(req)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    return Response.json(await loadShopProducts(), {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Pragma': 'no-cache',
      },
    })
  } catch (error: any) {
    console.error(error)
    return Response.json(
      { error: error?.message || 'Failed to load products' },
      { status: 500 },
    )
  }
}

export async function POST(req: Request) {
  try {
    if (!authorized(req)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()

    const keysToAdd: string[] = Array.isArray(body.keysToAdd)
      ? body.keysToAdd.map((k: unknown) => String(k).trim()).filter(Boolean)
      : []

    const newProduct: ShopProduct = {
      id: Date.now().toString(),
      name: String(body.name || ''),
      description: String(body.description || ''),
      priceCents: Math.max(0, Math.round(Number(body.priceCents) || 0)),
      currency: String(body.currency || 'usd').toLowerCase(),
      durationLabel: String(body.durationLabel || ''),
      imageUrl: String(body.imageUrl || ''),
      category: String(body.category || ''),
      active: body.active !== false,
      keys: keysToAdd,
      soldCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    await updateShopProducts(products => {
      products.unshift(newProduct)
      return { changed: true, value: undefined }
    })

    return Response.json(newProduct)
  } catch (error: any) {
    console.error(error)
    return Response.json(
      { error: error?.message || 'Failed to create product' },
      { status: 500 },
    )
  }
}

export async function PUT(req: Request) {
  try {
    if (!authorized(req)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    if (!body.id) {
      return Response.json({ error: 'Product ID required' }, { status: 400 })
    }

    const keysToAdd: string[] = Array.isArray(body.keysToAdd)
      ? body.keysToAdd.map((k: unknown) => String(k).trim()).filter(Boolean)
      : []
    const keysToRemove: string[] = Array.isArray(body.removeKeys)
      ? body.removeKeys.map((k: unknown) => String(k))
      : []

    const { keysToAdd: _omit, removeKeys: _omit2, id: _id, ...updates } = body

    const updated = await updateShopProducts(products => {
      const index = products.findIndex(p => p.id === body.id)
      if (index === -1) return { changed: false, value: null }

      let keys = products[index].keys
      if (keysToRemove.length) {
        const removeSet = new Set(keysToRemove)
        keys = keys.filter(k => !removeSet.has(k))
      }
      if (keysToAdd.length) {
        // Don't accept a key that's already in stock — a duplicate would let
        // the same key be sold twice.
        const existing = new Set(keys)
        keys = [...keys, ...keysToAdd.filter(k => !existing.has(k))]
      }

      products[index] = {
        ...products[index],
        ...updates,
        keys,
        updatedAt: new Date().toISOString(),
      }
      return { changed: true, value: products[index] }
    })

    if (!updated) {
      return Response.json({ error: 'Product not found' }, { status: 404 })
    }

    return Response.json(updated)
  } catch (error: any) {
    console.error(error)
    return Response.json(
      { error: error?.message || 'Failed to update product' },
      { status: 500 },
    )
  }
}

export async function DELETE(req: Request) {
  try {
    if (!authorized(req)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    if (!body.id) {
      return Response.json({ error: 'Product ID required' }, { status: 400 })
    }

    const removed = await updateShopProducts(products => {
      const index = products.findIndex(p => p.id === body.id)
      if (index === -1) return { changed: false, value: false }
      products.splice(index, 1)
      return { changed: true, value: true }
    })

    return Response.json({ success: true, deletedId: body.id, existed: removed })
  } catch (error: any) {
    console.error(error)
    return Response.json(
      { error: error?.message || 'Failed to delete product' },
      { status: 500 },
    )
  }
}
