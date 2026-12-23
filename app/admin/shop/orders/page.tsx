'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { ChevronLeftIcon, RefreshIcon, ActivityIcon, CheckIcon, ClockIcon, AlertIcon, MailIcon, TrashIcon, BoltIcon, XIcon } from '@/components/Icons'
import Modal from '@/components/Modal'
import { PageHead, Empty, btnDanger } from '@/components/AdminUI'
import { useToast } from '@/components/Toast'
import type { ShopOrder } from '@/lib/shop'

function getAdminKey() {
  if (typeof window === 'undefined') return 'voidhub123'
  return localStorage.getItem('voidhub_password') || 'voidhub123'
}

function formatPrice(cents: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100)
  } catch {
    return `$${(cents / 100).toFixed(2)}`
  }
}

function StatusChip({ status }: { status: ShopOrder['status'] }) {
  if (status === 'fulfilled') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[0.7rem] font-body border bg-success/10 text-success border-success/30 whitespace-nowrap">
        <CheckIcon size={11} />Fulfilled
      </span>
    )
  }
  if (status === 'paid_no_stock') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[0.7rem] font-body border bg-danger/10 text-danger border-danger/30 whitespace-nowrap">
        <AlertIcon size={11} />Paid — out of stock
      </span>
    )
  }
  if (status === 'cancelled') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[0.7rem] font-body border bg-white/[0.04] text-[#a3a3a3] border-[#333] whitespace-nowrap">
        <XIcon size={11} />Cancelled
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[0.7rem] font-body border bg-warning/10 text-warning border-warning/30 whitespace-nowrap">
      <ClockIcon size={11} />Pending
    </span>
  )
}

export default function AdminShopOrdersPage() {
  const { showToast } = useToast()
  const [orders, setOrders] = useState<ShopOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [fulfillingId, setFulfillingId] = useState<string | null>(null)

  const loadOrders = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/shop/orders', {
        headers: { 'x-admin-key': getAdminKey() },
      })
      if (!res.ok) throw new Error('Failed to load orders')
      const data = await res.json()
      setOrders(Array.isArray(data) ? data : [])
      setSelected(new Set())
    } catch (e: any) {
      showToast(e.message, 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => { loadOrders() }, [loadOrders])

  const testCount = useMemo(() => orders.filter(o => o.isTest).length, [orders])
  const allSelected = orders.length > 0 && selected.size === orders.length

  const toggleOne = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = () => {
    setSelected(allSelected ? new Set() : new Set(orders.map(o => o.id)))
  }

  const selectAllTest = () => {
    setSelected(new Set(orders.filter(o => o.isTest).map(o => o.id)))
  }

  const canFulfill = (order: ShopOrder) => order.status !== 'fulfilled' && order.status !== 'cancelled' && !order.isTest

  const handleFulfill = async (id: string) => {
    setFulfillingId(id)
    try {
      const res = await fetch('/api/admin/shop/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': getAdminKey() },
        body: JSON.stringify({ id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`)
      showToast(
        data.partial
          ? `Delivered ${data.deliveredKeys.length} key(s) — stock ran out before the full order`
          : `Order fulfilled — ${data.deliveredKeys.length} key(s) delivered${data.emailSent ? ' and emailed' : ''}`,
        data.partial ? 'error' : 'success',
      )
      await loadOrders()
    } catch (e: any) {
      showToast(e.message, 'error')
    } finally {
      setFulfillingId(null)
    }
  }

  const handleDeleteSelected = async () => {
    if (selected.size === 0) return
    setDeleting(true)
    try {
      const res = await fetch('/api/admin/shop/orders', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': getAdminKey() },
        body: JSON.stringify({ ids: Array.from(selected) }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`)
      showToast(`Deleted ${data.deletedCount} order${data.deletedCount === 1 ? '' : 's'}`, 'success')
      setDeleteConfirmOpen(false)
      await loadOrders()
    } catch (e: any) {
      showToast(e.message, 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto">
      <Link href="/admin/shop" className="inline-flex items-center gap-1.5 text-[#a3a3a3] hover:text-white text-xs mb-3 transition-colors">
        <ChevronLeftIcon size={14} /> Back to products
      </Link>

      <PageHead
        eyebrow="Store"
        title="Orders"
        subtitle="Completed, pending, and test orders with delivered keys."
        actions={
          <>
            {testCount > 0 && selected.size === 0 && (
              <button onClick={selectAllTest} className="btn-outline h-10 px-4 text-xs !border-warning/40 !text-warning">
                Select {testCount} test order{testCount === 1 ? '' : 's'}
              </button>
            )}
            {selected.size > 0 && (
              <button onClick={() => setDeleteConfirmOpen(true)} className={btnDanger}>
                <TrashIcon size={14} /> Delete {selected.size}
              </button>
            )}
            <button onClick={loadOrders} aria-label="Refresh orders" className="btn-outline h-10 px-4 text-sm">
              <RefreshIcon size={14} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
          </>
        }
      />

      {loading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="admin-section rounded-2xl border border-[#26262c] animate-pulse h-16" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <Empty
          icon={<ActivityIcon size={20} />}
          title="No orders yet"
          body="Orders will show up here once checkout is live."
        />
      ) : (
        <>
          {/* Card list — below sm */}
          <div className="flex flex-col gap-3 sm:hidden">
            {orders.map(order => (
              <div key={order.id} className={`admin-section rounded-2xl border p-4 transition-colors ${selected.has(order.id) ? '!border-white/50' : ''}`}>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selected.has(order.id)}
                      onChange={() => toggleOne(order.id)}
                      aria-label={`Select order for ${order.productName}`}
                      className="mt-1 w-4 h-4 shrink-0 accent-white cursor-pointer"
                    />
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-sm font-medium text-white">{order.productName}</p>
                        {order.isTest && (
                          <span className="px-1.5 py-0.5 rounded border border-warning/40 bg-warning/10 text-warning text-[0.6rem] uppercase tracking-wider">Test</span>
                        )}
                      </div>
                      <p className="font-gmono text-base text-[#e4e4e9] mt-0.5 tabular-nums">
                        {order.isTest ? 'No charge' : formatPrice(order.amountTotal, order.currency)}
                      </p>
                      {order.presentmentAmount != null && order.presentmentCurrency && order.presentmentCurrency !== order.currency && (
                        <p className="text-[0.7rem] text-[#999]">
                          paid {formatPrice(order.presentmentAmount, order.presentmentCurrency)}
                        </p>
                      )}
                    </div>
                  </div>
                  <StatusChip status={order.status} />
                </div>
                <dl className="flex flex-col gap-1.5 text-xs border-t border-[#222228] pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#999]">Email</dt>
                    <dd className="flex items-center gap-1.5 text-[#d4d4d4] truncate">
                      {order.customerEmail || '—'}
                      {order.customerEmail && order.status === 'fulfilled' && (
                        <span title={order.emailSent ? 'Delivery email sent' : 'Delivery email not sent'}>
                          <MailIcon size={11} className={order.emailSent ? 'text-success shrink-0' : 'text-[#8a8a8a] shrink-0'} />
                        </span>
                      )}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#999]">Qty</dt>
                    <dd className="text-[#d4d4d4]">{order.quantity}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#999]">{order.deliveredKeys && order.deliveredKeys.length > 1 ? 'Keys' : 'Key'}</dt>
                    <dd className="text-[#d4d4d4] font-gmono text-right break-all">
                      {order.deliveredKeys?.length ? order.deliveredKeys.join(', ') : '—'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#999]">Date</dt>
                    <dd className="text-[#d4d4d4]">{new Date(order.createdAt).toLocaleString()}</dd>
                  </div>
                </dl>
                {canFulfill(order) && (
                  <button
                    onClick={() => handleFulfill(order.id)}
                    disabled={fulfillingId === order.id}
                    className="mt-3 w-full flex items-center justify-center gap-1.5 h-10 rounded-xl border border-success/40 text-success text-xs hover:bg-success/10 transition-all disabled:opacity-50"
                  >
                    <BoltIcon size={13} />
                    {fulfillingId === order.id ? 'Fulfilling…' : 'Fulfill now'}
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Table — sm and up */}
          <div className="hidden sm:block overflow-x-auto admin-section rounded-2xl border border-[#26262c]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#222228] text-[#999] font-gmono text-[0.65rem] uppercase tracking-wider">
                  <th className="text-left pl-4 pr-2 py-3.5 w-8">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Select all orders"
                      className="w-4 h-4 accent-white cursor-pointer"
                    />
                  </th>
                  <th className="text-left px-4 py-3.5 font-normal">Product</th>
                  <th className="text-left px-4 py-3.5 font-normal">Qty</th>
                  <th className="text-left px-4 py-3.5 font-normal">Amount</th>
                  <th className="text-left px-4 py-3.5 font-normal">Email</th>
                  <th className="text-left px-4 py-3.5 font-normal">Status</th>
                  <th className="text-left px-4 py-3.5 font-normal">Key(s)</th>
                  <th className="text-left px-4 py-3.5 font-normal">Date</th>
                  <th className="text-left px-4 py-3.5 font-normal"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e1e24]">
                {orders.map(order => (
                  <tr key={order.id} className={`transition-colors hover:bg-white/[0.02] ${selected.has(order.id) ? 'bg-white/[0.06]' : ''}`}>
                    <td className="pl-4 pr-2 py-3.5">
                      <input
                        type="checkbox"
                        checked={selected.has(order.id)}
                        onChange={() => toggleOne(order.id)}
                        aria-label={`Select order for ${order.productName}`}
                        className="w-4 h-4 accent-white cursor-pointer"
                      />
                    </td>
                    <td className="px-4 py-3.5 text-white">
                      <div className="flex items-center gap-1.5">
                        <span>{order.productName}</span>
                        {order.isTest && (
                          <span className="px-1.5 py-0.5 rounded border border-warning/40 bg-warning/10 text-warning text-[0.6rem] uppercase tracking-wider">Test</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[#a3a3a3] tabular-nums">{order.quantity}</td>
                    <td className="px-4 py-3.5 text-[#e4e4e9] font-gmono tabular-nums">
                      {order.isTest ? <span className="text-[#8a8a8a]">—</span> : formatPrice(order.amountTotal, order.currency)}
                      {order.presentmentAmount != null && order.presentmentCurrency && order.presentmentCurrency !== order.currency && (
                        <span className="block text-[0.65rem] text-[#999]">
                          paid {formatPrice(order.presentmentAmount, order.presentmentCurrency)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-[#a3a3a3]">
                      <div className="flex items-center gap-1.5">
                        <span>{order.customerEmail || '—'}</span>
                        {order.customerEmail && order.status === 'fulfilled' && (
                          <span title={order.emailSent ? 'Delivery email sent' : 'Delivery email not sent'}>
                            <MailIcon size={12} className={order.emailSent ? 'text-success' : 'text-[#8a8a8a]'} />
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <StatusChip status={order.status} />
                        {order.manuallyFulfilled && (
                          <span title="Fulfilled manually by an admin, not by the webhook">
                            <BoltIcon size={12} className="text-warning" />
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 max-w-[220px]">
                      {order.deliveredKeys?.length ? (
                        <code data-selectable className="text-xs text-[#d4d4d4] font-gmono block truncate select-text" title={order.deliveredKeys.join(', ')}>
                          {order.deliveredKeys.join(', ')}
                        </code>
                      ) : (
                        <span className="text-[#8a8a8a]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-[#999] text-xs whitespace-nowrap">
                      {new Date(order.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5">
                      {canFulfill(order) && (
                        <button
                          data-compact
                          onClick={() => handleFulfill(order.id)}
                          disabled={fulfillingId === order.id}
                          className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-success/40 text-success text-xs hover:bg-success/10 transition-all disabled:opacity-50 whitespace-nowrap"
                        >
                          <BoltIcon size={12} />
                          {fulfillingId === order.id ? 'Fulfilling…' : 'Fulfill now'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal isOpen={deleteConfirmOpen} onClose={() => setDeleteConfirmOpen(false)} title="Delete orders?" maxWidth="max-w-[400px]">
        <p className="text-sm text-[#a3a3a3] leading-relaxed">
          Delete <span className="text-white font-medium">{selected.size} order{selected.size === 1 ? '' : 's'}</span>? This only removes the order record — it does not
          affect stock, sold counts, or anything already delivered. This cannot be undone.
        </p>
        <div className="flex items-center justify-end gap-2 mt-6">
          <button onClick={() => setDeleteConfirmOpen(false)} disabled={deleting} className="h-10 px-4 rounded-full text-sm text-[#a3a3a3] hover:text-white disabled:opacity-50">
            Cancel
          </button>
          <button onClick={handleDeleteSelected} disabled={deleting} className={btnDanger}>
            <TrashIcon size={14} /> {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </Modal>
    </div>
  )
}
