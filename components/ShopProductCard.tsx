'use client'

import { useState } from 'react'
import { ClockIcon, CartIcon, ChevronRightIcon } from '@/components/Icons'

export interface PublicShopProduct {
  id: string
  name: string
  description: string
  priceCents: number
  currency: string
  durationLabel: string
  imageUrl: string
  category: string
  stock: number
  soldCount: number
}

interface ShopProductCardProps {
  product: PublicShopProduct
  onBuy: (product: PublicShopProduct) => void
  buying: boolean
}

function formatPrice(cents: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(cents / 100)
  } catch {
    return `$${(cents / 100).toFixed(2)}`
  }
}

export default function ShopProductCard({ product, onBuy, buying }: ShopProductCardProps) {
  const soldOut = product.stock < 1
  const lowStock = !soldOut && product.stock <= 5
  const [imageError, setImageError] = useState(false)

  return (
    <div className="product-card mono-card group relative flex flex-col overflow-hidden">
      <div className="relative aspect-[16/10] w-full bg-[#0b0b0b] overflow-hidden">
        {product.imageUrl && !imageError ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            className="w-full h-full object-cover opacity-95 transition-all duration-500 group-hover:opacity-100 group-hover:scale-[1.03]"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <img src="/logo.png" alt="" className="object-contain w-3/5 h-full" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-transparent to-transparent" />

        {product.category && (
          <span className="absolute top-3 left-3 inline-flex items-center h-6 px-2.5 rounded-full border border-white/15 bg-black/60 backdrop-blur-sm font-gmono text-[0.6rem] uppercase tracking-[0.12em] text-[#c9c9c9]">
            {product.category}
          </span>
        )}
        <span
          className={`absolute top-3 right-3 inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full border backdrop-blur-sm font-gmono text-[0.6rem] uppercase tracking-[0.12em] ${
            soldOut
              ? 'border-[#3a3a3a] bg-black/60 text-[#7a7a7a]'
              : 'border-white/20 bg-black/60 text-white'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${soldOut ? 'bg-[#5a5a5a]' : lowStock ? 'bg-[#d9d9d9]' : 'bg-white'}`} />
          {soldOut ? 'sold out' : `${product.stock} in stock`}
        </span>
      </div>

      <div className="flex flex-col flex-1 p-5 md:p-6 gap-3">
        <h3 className="text-[1.05rem] font-medium tracking-tight text-white leading-tight">{product.name}</h3>
        <p className="text-[0.82rem] text-[#8a8a8a] leading-relaxed line-clamp-2 flex-1">
          {product.description}
        </p>

        {product.durationLabel && (
          <div className="flex items-center gap-1.5 text-[#6b6b6b] font-gmono text-[0.68rem] uppercase tracking-[0.12em]">
            <ClockIcon size={12} />
            <span>{product.durationLabel}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-4 mt-auto border-t border-[#1a1a1a]">
          <span className="font-display font-semibold text-[1.6rem] text-white tabular-nums tracking-tight">
            {formatPrice(product.priceCents, product.currency)}
          </span>
          <button
            onClick={() => onBuy(product)}
            disabled={soldOut || buying}
            className="btn-white h-10 px-4 text-sm disabled:opacity-40 disabled:pointer-events-none"
          >
            <span>{soldOut ? 'Sold out' : buying ? 'Starting…' : 'Buy'}</span>
            {!soldOut && !buying && <ChevronRightIcon size={14} />}
          </button>
        </div>
      </div>
    </div>
  )
}
