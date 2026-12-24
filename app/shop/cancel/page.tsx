import Link from 'next/link'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { XIcon } from '@/components/Icons'

export default function ShopCancelPage() {
  return (
    <div className="min-h-screen flex flex-col bg-black font-display">
      <Navbar />
      <main className="identity-page flex-1 relative px-4 pt-32 md:pt-40 pb-24 flex items-center justify-center mono-grain">
        <div className="absolute inset-0 mono-spot pointer-events-none" />
        <div className="absolute inset-0 mono-dots pointer-events-none" />
        <div className="relative w-full max-w-md mx-auto">
          <div className="mono-card p-8 text-center flex flex-col items-center">
            <span className="w-12 h-12 rounded-2xl border border-[#262626] bg-white/[0.03] flex items-center justify-center mb-5">
              <XIcon size={22} className="text-[#a3a3a3]" />
            </span>
            <h1 className="text-2xl font-semibold tracking-tight text-white">Checkout cancelled</h1>
            <p className="mt-2 text-sm text-[#999] leading-relaxed max-w-xs">
              No payment was made. You can head back to the store and try again anytime.
            </p>
            <Link
              href="/shop"
              className="btn-white h-11 px-6 mt-6 text-sm"
            >
              Back to store
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
