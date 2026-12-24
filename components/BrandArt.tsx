'use client'

import { useEffect, useState } from 'react'

/** Decorative parts of the supplied artwork. Headings and controls stay live. */
export function GameWall({ priority = false }: { priority?: boolean }) {
  const [src, setSrc] = useState('/art/wall.png')
  useEffect(() => {
    let updated = Date.now()
    const refresh = () => {
      if (document.hidden || Date.now() - updated < 300_000) return
      updated = Date.now()
      setSrc('/art/wall.png?v=' + Math.floor(updated / 300_000))
    }
    const timer = setInterval(refresh, 300_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return (
    <div className="game-wall" aria-hidden="true">
      <img src={src} onError={() => setSrc('/game-wall.webp')} alt="" width="1070" height="1080"
        fetchPriority={priority ? 'high' : 'auto'} decoding="async" />
    </div>
  )
}

export function LightTrail() {
  return (
    <svg className="light-trail" aria-hidden="true" viewBox="0 0 900 580" fill="none" preserveAspectRatio="none">
      <path d="M-15 83C202 90 364-76 954 107" />
      <path d="M-22 186C132 103 282 373 614 149S859 101 960 150" />
      <path d="M-22 452C172 500 371 598 836 476" />
    </svg>
  )
}

export function BrandMark({ src = '' }: { src?: string }) {
  return (
    <span className={src ? 'brand-mark custom-mark' : 'brand-mark'} aria-hidden="true">
      <img src={src || '/logo.png'} alt="" width="256" height="256" />
    </span>
  )
}
