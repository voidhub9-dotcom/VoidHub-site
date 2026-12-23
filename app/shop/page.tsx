'use client'

import { useState, useEffect } from 'react'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import Modal from '@/components/Modal'
import ShopProductCard, { PublicShopProduct } from '@/components/ShopProductCard'
import { ToastProvider, useToast } from '@/components/Toast'
import { ShopIcon, CartIcon, ShieldIcon, PlusIcon } from '@/components/Icons'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function ShopPageInner() {
  const { showToast } = useToast()
  const [products, setProducts] = useState<PublicShopProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<PublicShopProduct | null>(null)
  const [email, setEmail] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [buying, setBuying] = useState(false)

  useEffect(() => {
    fetch('/api/public/shop/products')
      .then(r => r.json())
      .then(data => {
        setProducts(Array.isArray(data) ? data : [])
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  const maxQty = selected ? Math.min(10, selected.stock) : 1

  const openBuyModal = (product: PublicShopProduct) => {
    setSelected(product)
    setEmail('')
    setQuantity(1)
  }

  const adjustQuantity = (delta: number) => {
    setQuantity(q => Math.max(1, Math.min(maxQty, q + delta)))
  }

  const handleCheckout = async () => {
    if (!selected || buying) return

    const trimmedEmail = email.trim()
    // Optional, but if they typed something, it has to be valid — catches
    // typos before they get redirected to Stripe.
    if (trimmedEmail && !EMAIL_REGEX.test(trimmedEmail)) {
      showToast('Enter a valid email address', 'error')
      return
    }

    setBuying(true)
    try {
      const res = await fetch('/api/shop/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: selected.id, quantity, email: trimmedEmail || undefined }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to start checkout')
      window.location.href = data.url
    } catch (e: any) {
      showToast(e.message, 'error')
      setBuying(false)
    }
  }

  const handleEmailKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleCheckout()
    }
  }

  return (
    <div className="min-h-screen bg-black font-display">
      <Navbar />

      {/* Hero */}
      <section className="relative px-4 pt-32 md:pt-40 pb-12 md:pb-16 mono-grain">
        <div className="absolute inset-0 mono-spot pointer-events-none" />
        <div className="absolute inset-0 mono-dots pointer-events-none" />
        <div className="relative max-w-6xl mx-auto flex flex-col items-start">
          <span className="inline-flex items-center gap-2 h-7 px-3 rounded-full border border-[#262626] bg-white/[0.03] font-gmono text-[0.68rem] text-[#a3a3a3]">
            <span className="w-1.5 h-1.5 rounded-full bg-white" />
            store · instant delivery
          </span>
          <h1 className="mt-6 font-semibold tracking-[-0.045em] leading-[0.98] text-[clamp(2.4rem,6vw,4.4rem)] text-chrome">
            Premium keys,
            <br />
            <span className="text-fade">delivered instantly.</span>
          </h1>
          <p className="mt-5 text-[#999] text-base md:text-lg max-w-xl leading-relaxed">
            Pick a plan, pay through Stripe, and your key appears on screen the moment the
            payment clears. No waiting on a moderator.
          </p>
        </div>
      </section>

      <main className="px-4 pb-24">
        <div className="max-w-6xl mx-auto">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="mono-card overflow-hidden">
                  <div className="aspect-[16/10] bg-[#111] animate-pulse" />
                  <div className="p-5 md:p-6 space-y-3">
                    <div className="h-4 w-2/3 rounded bg-[#181818] animate-pulse" />
                    <div className="h-3 w-full rounded bg-[#141414] animate-pulse" />
                    <div className="h-3 w-4/5 rounded bg-[#141414] animate-pulse" />
                    <div className="pt-4 mt-2 border-t border-[#1a1a1a] flex items-center justify-between">
                      <div className="h-6 w-16 rounded bg-[#181818] animate-pulse" />
                      <div className="h-10 w-20 rounded-full bg-[#181818] animate-pulse" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : products.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {products.map(product => (
                <ShopProductCard
                  key={product.id}
                  product={product}
                  onBuy={openBuyModal}
                  buying={buying && selected?.id === product.id}
                />
              ))}
            </div>
          ) : (
            <div className="mono-card flex flex-col items-center text-center px-6 py-16">
              <span className="w-12 h-12 rounded-2xl border border-[#262626] bg-white/[0.03] flex items-center justify-center">
                <ShopIcon size={22} className="text-[#8a8a8a]" />
              </span>
              <p className="mt-5 text-lg font-medium text-white">Nothing in stock right now</p>
              <p className="mt-1.5 text-sm text-[#999] max-w-sm">
                Plans drop here as soon as keys are stocked. Join the Discord to hear about
                restocks first.
              </p>
            </div>
          )}

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-[#1c1c1c] bg-[#070707] px-5 py-4 text-center sm:text-left">
            <p className="flex items-center gap-2 text-xs text-[#8a8a8a] font-gmono uppercase tracking-[0.12em]">
              <ShieldIcon size={14} className="text-[#a3a3a3] shrink-0" />
              secured by stripe · keys delivered automatically
            </p>
            <p className="text-xs text-[#8a8a8a]">
              Problems with an order? Open a ticket in the Discord.
            </p>
          </div>
        </div>
      </main>

      <Footer />

      <Modal
        isOpen={!!selected}
        onClose={() => !buying && setSelected(null)}
        title={selected ? `Buy ${selected.name}` : ''}
        maxWidth="max-w-[420px]"
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center justify-between px-4 py-3 rounded-xl border border-[#1f1f1f] bg-[#0a0a0a]">
              <span className="text-xs font-gmono uppercase tracking-[0.12em] text-[#8a8a8a]">
                {selected.durationLabel || selected.name}
              </span>
              <span className="font-gmono text-lg text-white tabular-nums">
                {new Intl.NumberFormat('en-US', { style: 'currency', currency: selected.currency.toUpperCase() }).format((selected.priceCents * quantity) / 100)}
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block font-gmono text-[0.62rem] uppercase tracking-[0.16em] text-[#8a8a8a]">Quantity</label>
                <span className="font-gmono text-[0.62rem] uppercase tracking-[0.16em] text-[#8a8a8a]">{selected.stock} in stock</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => adjustQuantity(-1)}
                  disabled={quantity <= 1}
                  aria-label="Decrease quantity"
                  className="w-10 h-10 shrink-0 flex items-center justify-center rounded-xl border border-[#262626] text-[#a3a3a3] text-lg hover:border-[#4a4a4a] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-all"
                >
                  −
                </button>
                <span className="flex-1 text-center font-gmono text-lg text-white tabular-nums" aria-live="polite">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => adjustQuantity(1)}
                  disabled={quantity >= maxQty}
                  aria-label="Increase quantity"
                  className="w-10 h-10 shrink-0 flex items-center justify-center rounded-xl border border-[#262626] text-[#a3a3a3] hover:border-[#4a4a4a] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-all"
                >
                  <PlusIcon size={16} />
                </button>
              </div>
            </div>

            <div>
              <label className="block font-gmono text-[0.62rem] uppercase tracking-[0.16em] text-[#8a8a8a] mb-2">
                Email <span className="normal-case tracking-normal text-[#777]">(optional — for your receipt)</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                onKeyDown={handleEmailKeyDown}
                placeholder="you@example.com"
                className="w-full h-11 px-4 rounded-xl bg-black border border-[#262626] text-white text-[16px] md:text-sm placeholder:text-[#777] focus:outline-none focus:border-[#6b6b6b] focus:shadow-[0_0_0_4px_rgba(255,255,255,0.05)] transition-all"
              />
            </div>

            <button
              onClick={handleCheckout}
              disabled={buying}
              className="btn-white w-full h-11 text-sm"
            >
              <CartIcon size={16} />
              <span>{buying ? 'Redirecting to Stripe…' : 'Continue to payment'}</span>
            </button>

            <p className="text-center text-[0.72rem] text-[#8a8a8a]">
              You&apos;ll finish checkout on Stripe&apos;s secure page.
            </p>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default function ShopPage() {
  return (
    <ToastProvider>
      <ShopPageInner />
    </ToastProvider>
  )
}
