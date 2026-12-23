'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import {
  PlusIcon, SearchIcon, EditIcon, TrashIcon, AlertIcon, ImageIcon,
  RefreshIcon, ShopIcon, KeyIcon, ActivityIcon, MailIcon, ExternalIcon, CheckIcon,
} from '@/components/Icons'
import Modal from '@/components/Modal'
import { PageHead, StatStrip, Empty, inputCls, btnDanger } from '@/components/AdminUI'
import ShopProductModal, { ShopProductFormData } from '@/components/ShopProductModal'
import ShopEmailTemplateModal from '@/components/ShopEmailTemplateModal'
import StripeSetupGuide from '@/components/StripeSetupGuide'
import { useToast } from '@/components/Toast'
import type { ShopProduct } from '@/lib/shop'

function getAdminKey() {
  if (typeof window === 'undefined') return 'voidhub123'
  return localStorage.getItem('voidhub_password') || 'voidhub123'
}

async function apiShopProducts(method: string, body?: object) {
  const res = await fetch('/api/admin/shop/products', {
    method,
    headers: { 'Content-Type': 'application/json', 'x-admin-key': getAdminKey() },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  if (!res.ok) {
    const d = await res.json().catch(() => ({}))
    throw new Error(d.error || `HTTP ${res.status}`)
  }
  return res.json()
}

function formatPrice(cents: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100)
  } catch {
    return `$${(cents / 100).toFixed(2)}`
  }
}

export default function AdminShopPage() {
  const { showToast } = useToast()
  const [products, setProducts] = useState<ShopProduct[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<ShopProduct | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<ShopProduct | null>(null)
  const [testingProduct, setTestingProduct] = useState<ShopProduct | null>(null)
  const [testEmail, setTestEmail] = useState('')
  const [testSubmitting, setTestSubmitting] = useState(false)
  const [testResult, setTestResult] = useState<{ sessionId: string; emailSent: boolean; emailError?: string } | null>(null)
  const [emailTemplateOpen, setEmailTemplateOpen] = useState(false)

  const loadProducts = useCallback(async () => {
    setLoading(true)
    try {
      const data = await apiShopProducts('GET')
      setProducts(Array.isArray(data) ? data : [])
    } catch (e: any) {
      showToast(e.message, 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => { loadProducts() }, [loadProducts])

  const filtered = products.filter(p =>
    !searchQuery || p.name.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  const handleSave = async (data: ShopProductFormData) => {
    try {
      if (editingProduct) {
        await apiShopProducts('PUT', { id: editingProduct.id, ...data })
        showToast(`Updated "${data.name}"`, 'success')
      } else {
        await apiShopProducts('POST', data)
        showToast(`Added "${data.name}"`, 'success')
      }
      await loadProducts()
      setIsModalOpen(false)
      setEditingProduct(null)
    } catch (e: any) {
      showToast(e.message, 'error')
    }
  }

  const handleRunTest = async () => {
    if (!testingProduct) return
    setTestSubmitting(true)
    try {
      const res = await fetch('/api/admin/shop/test-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': getAdminKey() },
        body: JSON.stringify({ productId: testingProduct.id, email: testEmail.trim() || undefined }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`)
      setTestResult({ sessionId: data.sessionId, emailSent: data.emailSent, emailError: data.emailError })
      showToast(
        testEmail.trim()
          ? (data.emailSent ? 'Test order created — email sent' : `Email did NOT send: ${data.emailError || 'unknown error'}`)
          : 'Test order created',
        data.emailSent || !testEmail.trim() ? 'success' : 'error',
      )
    } catch (e: any) {
      showToast(e.message, 'error')
    } finally {
      setTestSubmitting(false)
    }
  }

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('panel') === 'email-template') setEmailTemplateOpen(true)
  }, [])

  const closeTestModal = () => {
    setTestingProduct(null)
    setTestEmail('')
    setTestResult(null)
  }

  const handleDelete = async () => {
    if (!deleteConfirm) return
    try {
      await apiShopProducts('DELETE', { id: deleteConfirm.id })
      showToast(`Deleted "${deleteConfirm.name}"`, 'success')
      await loadProducts()
      setDeleteConfirm(null)
    } catch (e: any) {
      showToast(e.message, 'error')
    }
  }

  const stats = {
    total: products.length,
    active: products.filter(p => p.active).length,
    stock: products.reduce((sum, p) => sum + p.keys.length, 0),
    sold: products.reduce((sum, p) => sum + p.soldCount, 0),
  }

  return (
    <div className="max-w-6xl mx-auto">
      <PageHead
        eyebrow="Store"
        title="Products"
        subtitle="Manage store listings, stock keys, and delivery emails."
        actions={
          <>
            <Link href="/admin/shop/orders" className="btn-outline h-10 px-4 text-sm">
              <ActivityIcon size={15} /> Orders
            </Link>
            <button onClick={() => setEmailTemplateOpen(true)} className="btn-outline h-10 px-4 text-sm">
              <MailIcon size={15} /> Email template
            </button>
            <button onClick={loadProducts} aria-label="Refresh products" className="btn-outline w-10 h-10">
              <RefreshIcon size={15} className={loading ? 'animate-spin' : ''} />
            </button>
            <button onClick={() => { setEditingProduct(null); setIsModalOpen(true) }} className="btn-white h-10 px-5 text-sm">
              <PlusIcon size={15} /> Add product
            </button>
          </>
        }
      />

      <StripeSetupGuide />

      <StatStrip items={[
        { label: 'Total products', value: loading ? '–' : stats.total, sub: 'in catalog' },
        { label: 'Active', value: loading ? '–' : stats.active, sub: 'live in store', dot: 'bg-success' },
        { label: 'Keys in stock', value: loading ? '–' : stats.stock, sub: 'ready to deliver' },
        { label: 'Total sold', value: loading ? '–' : stats.sold, sub: 'completed orders', dot: 'bg-white' },
      ]} />

      {/* Search */}
      <div className="relative mb-6">
        <SearchIcon size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8a8a8a]" />
        <input
          type="search"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Search products…"
          className={`${inputCls} !pl-10`}
        />
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="admin-section rounded-2xl border border-[#26262c] animate-pulse h-64" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Empty
          icon={<ShopIcon size={20} />}
          title={products.length === 0 ? 'No products yet' : 'Nothing matches that'}
          body={products.length === 0 ? 'Add your first product to start selling keys.' : 'Try another search term.'}
          action={products.length === 0 ? (
            <button onClick={() => { setEditingProduct(null); setIsModalOpen(true) }} className="btn-white h-10 px-5 text-sm">
              <PlusIcon size={15} /> Add product
            </button>
          ) : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(product => (
            <div
              key={product.id}
              className="admin-section rounded-2xl border border-[#26262c] overflow-hidden flex flex-col hover:border-[#4c4c58] transition-colors"
            >
              <div className="relative h-32 bg-[#0b0b0e] overflow-hidden">
                {product.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={product.imageUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full mono-dots flex items-center justify-center">
                    <ImageIcon size={22} className="text-[#444]" />
                  </div>
                )}
                <span className={`absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[0.6rem] font-gmono uppercase tracking-wider border ${
                  product.active
                    ? 'bg-success/15 text-success border-success/35 backdrop-blur-sm'
                    : 'bg-black/75 text-[#a3a3a3] border-[#333] backdrop-blur-sm'
                }`}>
                  {product.active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div className="p-4 flex-1 flex flex-col">
                <h3 className="font-semibold text-white text-[0.95rem] mb-1 truncate">{product.name}</h3>
                <p className="text-[#999] text-xs line-clamp-2 mb-3 flex-1 leading-relaxed">{product.description || 'No description'}</p>
                <div className="flex items-center justify-between text-xs mb-3.5 pt-3 border-t border-[#222228]">
                  <span className="font-gmono text-sm font-medium text-white tabular-nums">{formatPrice(product.priceCents, product.currency)}</span>
                  <span className={`flex items-center gap-1 font-gmono text-[0.7rem] ${product.keys.length < 1 ? 'text-danger' : product.keys.length <= 5 ? 'text-warning' : 'text-[#a3a3a3]'}`}>
                    <KeyIcon size={11} />{product.keys.length} in stock
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    data-compact
                    onClick={() => { setEditingProduct(product); setIsModalOpen(true) }}
                    className="btn-outline flex-1 h-9 text-xs"
                  >
                    <EditIcon size={13} /> Edit
                  </button>
                  <button
                    data-compact
                    onClick={() => setTestingProduct(product)}
                    title="Simulate a test order — no Stripe, no real charge"
                    aria-label={`Test order for ${product.name}`}
                    className="w-9 h-9 rounded-lg border border-[#323239] bg-[#1b1b20] flex items-center justify-center text-[#a3a3a3] hover:border-white/40 hover:text-white transition-colors"
                  >
                    <MailIcon size={13} />
                  </button>
                  <button
                    data-compact
                    onClick={() => setDeleteConfirm(product)}
                    aria-label={`Delete ${product.name}`}
                    className="w-9 h-9 rounded-lg border border-[#323239] bg-[#1b1b20] flex items-center justify-center text-[#a3a3a3] hover:border-danger/50 hover:text-danger transition-colors"
                  >
                    <TrashIcon size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal isOpen={isModalOpen} onClose={() => { setIsModalOpen(false); setEditingProduct(null) }} title={editingProduct ? 'Edit product' : 'Add product'} maxWidth="max-w-[560px]">
        <ShopProductModal product={editingProduct} onSave={handleSave} onCancel={() => { setIsModalOpen(false); setEditingProduct(null) }} />
      </Modal>

      {/* Test order — simulates the delivery pipeline without touching Stripe or real stock */}
      <Modal isOpen={!!testingProduct} onClose={closeTestModal} title="Simulate test order" maxWidth="max-w-[440px]">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-[#a3a3a3] leading-relaxed">
            Creates a fake order for <strong className="text-white">{testingProduct?.name}</strong> with a synthetic key —
            no Stripe involved, no real charge, and your actual stock/sales numbers stay untouched.
          </p>
          {!testResult ? (
            <>
              <div>
                <label htmlFor="test-email" className="block font-gmono text-[0.62rem] text-[#999] uppercase tracking-[0.16em] mb-2">
                  Email <span className="normal-case tracking-normal text-[#8a8a8a]">(optional — to test auto-delivery email)</span>
                </label>
                <input
                  id="test-email"
                  type="email"
                  value={testEmail}
                  onChange={e => setTestEmail(e.target.value)}
                  placeholder="you@example.com"
                  className={inputCls}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#181818]">
                <button onClick={closeTestModal} className="h-10 px-4 rounded-full text-sm text-[#a3a3a3] hover:text-white">
                  Cancel
                </button>
                <button onClick={handleRunTest} disabled={testSubmitting} className="btn-white h-10 px-5 text-sm disabled:opacity-50">
                  {testSubmitting ? 'Running…' : 'Run test'}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="bg-black border border-[#26262c] rounded-xl p-3.5 flex items-start gap-2.5">
                <CheckIcon size={16} className="text-success shrink-0 mt-0.5" />
                <p className="text-xs text-[#d4d4d4] leading-relaxed">
                  Test order created.{testEmail.trim() && testResult.emailSent && ' Email sent — check your inbox.'}
                </p>
              </div>
              {testEmail.trim() && !testResult.emailSent && (
                <div className="bg-danger/10 border border-danger/30 rounded-xl p-3.5 flex items-start gap-2.5">
                  <AlertIcon size={16} className="text-danger shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-danger font-semibold mb-0.5">Email did not send</p>
                    <p className="text-xs text-[#d4d4d4] break-words">{testResult.emailError || 'Unknown error'}</p>
                  </div>
                </div>
              )}
              <a
                href={`/shop/success?session_id=${testResult.sessionId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-white h-10 text-sm"
              >
                <ExternalIcon size={14} /> View success page
              </a>
              <button onClick={closeTestModal} className="btn-outline h-10 text-sm">
                Close
              </button>
            </>
          )}
        </div>
      </Modal>

      {/* Email delivery template */}
      <Modal isOpen={emailTemplateOpen} onClose={() => setEmailTemplateOpen(false)} title="Delivery email template" maxWidth="max-w-[820px]">
        <ShopEmailTemplateModal onClose={() => setEmailTemplateOpen(false)} />
      </Modal>

      {/* Delete Confirm */}
      <Modal isOpen={!!deleteConfirm} onClose={() => setDeleteConfirm(null)} title="Delete product?" maxWidth="max-w-[400px]">
        <p className="text-sm text-[#a3a3a3] leading-relaxed">
          Delete <span className="text-white font-medium">&ldquo;{deleteConfirm?.name}&rdquo;</span>? Any unsold keys will be lost. This cannot be undone.
        </p>
        <div className="flex items-center justify-end gap-2 mt-6">
          <button onClick={() => setDeleteConfirm(null)} className="h-10 px-4 rounded-full text-sm text-[#a3a3a3] hover:text-white">
            Cancel
          </button>
          <button onClick={handleDelete} className={btnDanger}>
            <TrashIcon size={14} /> Delete
          </button>
        </div>
      </Modal>
    </div>
  )
}
