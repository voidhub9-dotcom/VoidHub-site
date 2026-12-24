'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { CheckIcon, CopyIcon, ClockIcon, AlertIcon, MailIcon } from '@/components/Icons'

interface OrderStatus {
  status: 'pending' | 'fulfilled' | 'paid_no_stock' | 'cancelled'
  productName: string
  quantity: number
  deliveredKeys: string[] | null
  emailSent: boolean
}

const POLL_INTERVAL_MS = 2000
const MAX_POLLS = 15

function SuccessContent() {
  const searchParams = useSearchParams()
  const sessionId = searchParams.get('session_id')
  const [order, setOrder] = useState<OrderStatus | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [pollCount, setPollCount] = useState(0)

  useEffect(() => {
    if (!sessionId) return
    let cancelled = false

    const poll = async () => {
      try {
        const res = await fetch(`/api/shop/order/${sessionId}`)
        if (res.status === 404) {
          if (!cancelled) setNotFound(true)
          return
        }
        const data = await res.json()
        if (!cancelled) setOrder(data)
        if (!cancelled && data.status === 'pending' && pollCount < MAX_POLLS) {
          setTimeout(() => setPollCount(c => c + 1), POLL_INTERVAL_MS)
        }
      } catch {
        if (!cancelled) setNotFound(true)
      }
    }

    poll()
    return () => { cancelled = true }
  }, [sessionId, pollCount])

  const copySafe = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const el = document.createElement('textarea')
      el.value = text
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
    }
  }

  const handleCopy = async (key: string) => {
    await copySafe(key)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 2000)
  }

  const handleCopyAll = async () => {
    if (!order?.deliveredKeys) return
    await copySafe(order.deliveredKeys.join('\n'))
    setCopiedKey('__all__')
    setTimeout(() => setCopiedKey(null), 2000)
  }

  return (
    <main className="identity-page flex-1 relative px-4 pt-32 md:pt-40 pb-24 flex items-center justify-center mono-grain">
      <div className="absolute inset-0 mono-spot pointer-events-none" />
      <div className="absolute inset-0 mono-dots pointer-events-none" />
      <div className="relative w-full max-w-md mx-auto">
        <div className="mono-card p-8 text-center">
          {!sessionId || notFound ? (
            <>
              <span className="w-12 h-12 mx-auto mb-5 rounded-2xl border border-danger/30 bg-danger/10 flex items-center justify-center">
                <AlertIcon size={22} className="text-danger" />
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-white mb-2">Order not found</h1>
              <p className="text-sm text-[#999] leading-relaxed">
                We couldn&apos;t find a matching order. If you were just charged, check your
                email or contact support.
              </p>
            </>
          ) : !order || (order.status === 'pending' && pollCount < MAX_POLLS) ? (
            <>
              <div className="w-9 h-9 mx-auto mb-5 border-2 border-white/15 border-t-white rounded-full animate-spin" />
              <h1 className="text-2xl font-semibold tracking-tight text-white mb-2">Confirming payment…</h1>
              <p className="text-sm text-[#999]">
                This usually takes just a few seconds.
              </p>
            </>
          ) : order.status === 'fulfilled' && order.deliveredKeys && order.deliveredKeys.length > 0 ? (
            <>
              <span className="w-12 h-12 mx-auto mb-5 rounded-2xl border border-success/30 bg-success/10 flex items-center justify-center">
                <CheckIcon size={22} className="text-success" />
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-white mb-1.5">Payment successful</h1>
              <p className="text-sm text-[#999] mb-6">
                {order.productName}
                {order.deliveredKeys.length > 1 && ` · ${order.deliveredKeys.length} keys`}
              </p>
              <div className="flex flex-col gap-2 mb-4">
                {order.deliveredKeys.map((key, i) => (
                  <div key={i} className="flex items-center gap-2 bg-black border border-[#262626] rounded-xl px-4 py-3">
                    <code data-selectable className="flex-1 text-left font-gmono text-sm text-white break-all select-text">
                      {key}
                    </code>
                    <button
                      onClick={() => handleCopy(key)}
                      className="shrink-0 w-9 h-9 flex items-center justify-center rounded-lg text-[#a3a3a3] hover:text-white hover:bg-white/10 transition-colors"
                      aria-label={`Copy key ${i + 1}`}
                    >
                      {copiedKey === key ? <CheckIcon size={16} className="text-success" /> : <CopyIcon size={16} />}
                    </button>
                  </div>
                ))}
              </div>
              {order.deliveredKeys.length > 1 && (
                <button
                  onClick={handleCopyAll}
                  className="inline-flex items-center gap-1.5 mb-4 text-xs text-[#a3a3a3] hover:text-white transition-colors"
                >
                  {copiedKey === '__all__' ? <CheckIcon size={12} className="text-success" /> : <CopyIcon size={12} />}
                  {copiedKey === '__all__' ? 'Copied all keys' : 'Copy all keys'}
                </button>
              )}
              {order.quantity > order.deliveredKeys.length && (
                <p className="flex items-center justify-center gap-1.5 text-warning text-xs mb-3">
                  <AlertIcon size={12} /> Only {order.deliveredKeys.length} of {order.quantity} paid for were in
                  stock — contact support with your order reference for the rest.
                </p>
              )}
              <p className="text-[#8a8a8a] text-xs mb-2">
                Save {order.deliveredKeys.length > 1 ? 'these keys' : 'this key'} now — keep{' '}
                {order.deliveredKeys.length > 1 ? 'them' : 'it'} somewhere safe.
              </p>
              {order.emailSent && (
                <p className="flex items-center justify-center gap-1.5 text-[#8a8a8a] text-xs">
                  <MailIcon size={12} /> A copy was also emailed to you.
                </p>
              )}
            </>
          ) : order.status === 'cancelled' ? (
            <>
              <span className="w-12 h-12 mx-auto mb-5 rounded-2xl border border-warning/30 bg-warning/10 flex items-center justify-center">
                <ClockIcon size={22} className="text-warning" />
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-white mb-2">Checkout not completed</h1>
              <p className="text-sm text-[#999] leading-relaxed">
                This checkout expired without a payment, so nothing was charged and the stock
                was released. You can pick a plan again whenever you&apos;re ready.
              </p>
            </>
          ) : order.status === 'pending' ? (
            <>
              <span className="w-12 h-12 mx-auto mb-5 rounded-2xl border border-warning/30 bg-warning/10 flex items-center justify-center">
                <ClockIcon size={22} className="text-warning" />
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-white mb-2">Still confirming your payment</h1>
              <p className="text-sm text-[#999] leading-relaxed mb-4">
                Stripe hasn&apos;t confirmed this payment yet. If you were charged, your key will
                be emailed and this page will update — keep this reference for support:
              </p>
              <code data-selectable className="block rounded-xl border border-[#1f1f1f] bg-black px-3 py-2 font-gmono text-xs text-[#a3a3a3] break-all select-text">{sessionId}</code>
            </>
          ) : (
            <>
              <span className="w-12 h-12 mx-auto mb-5 rounded-2xl border border-warning/30 bg-warning/10 flex items-center justify-center">
                <ClockIcon size={22} className="text-warning" />
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-white mb-2">Payment received</h1>
              <p className="text-sm text-[#999] leading-relaxed mb-4">
                Your key is being prepared and will be delivered shortly. If it doesn&apos;t
                arrive, contact support with this order reference:
              </p>
              <code data-selectable className="block rounded-xl border border-[#1f1f1f] bg-black px-3 py-2 font-gmono text-xs text-[#a3a3a3] break-all select-text">{sessionId}</code>
            </>
          )}

          <Link
            href="/shop"
            className="btn-outline h-11 px-6 mt-6 text-sm"
          >
            Back to store
          </Link>
        </div>
      </div>
    </main>
  )
}

export default function ShopSuccessPage() {
  return (
    <div className="min-h-screen flex flex-col bg-black font-display">
      <Navbar />
      <Suspense fallback={
        <main className="identity-page flex-1 flex items-center justify-center pt-32 pb-24">
          <div className="w-8 h-8 border-2 border-white/15 border-t-white rounded-full animate-spin" />
        </main>
      }>
        <SuccessContent />
      </Suspense>
      <Footer />
    </div>
  )
}
