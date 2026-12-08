'use client'

import { useState, useEffect } from 'react'

const PREVIEW_SHOTS = [
  { src: '/ui/preview-window.png', alt: 'VoidHub window with tabs, toggles, sliders and a live log', w: 1920, h: 1116 },
  { src: '/ui/preview-island.png', alt: 'VoidHub Dynamic Island: compact pill, live session card and notifications', w: 1920, h: 836 },
  { src: '/ui/preview-elements.png', alt: 'VoidHub element sampler: status styles, log feed and tables', w: 1920, h: 556 },
]

export default function ScriptPreview() {
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setCurrent(c => (c + 1) % PREVIEW_SHOTS.length), 4200)
    return () => clearInterval(id)
  }, [])

  const ratio = PREVIEW_SHOTS[current]

  return (
    <div className="relative [perspective:2000px]">
      <div className="absolute left-[10%] right-[10%] -top-10 h-40 bg-white/10 blur-[80px] rounded-full" />
      <div className="relative [transform:rotateX(8deg)] origin-top">
        <div className="rounded-[18px] p-[1px] bg-gradient-to-b from-white/50 via-white/10 to-white/0 shadow-[0_-20px_80px_-30px_rgba(255,255,255,0.35)]">
          <div className="rounded-[17px] bg-[#070707] p-1.5">
            <div className="relative w-full overflow-hidden rounded-[14px]" style={{ aspectRatio: `${ratio.w} / ${ratio.h}`, transition: 'aspect-ratio 700ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}>
              {PREVIEW_SHOTS.map((shot, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={shot.src}
                  src={shot.src}
                  alt={shot.alt}
                  width={shot.w}
                  height={shot.h}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
                  style={{ opacity: i === current ? 1 : 0 }}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="flex justify-center gap-1.5 mt-3">
          {PREVIEW_SHOTS.map((_, i) => (
            <button
              key={i}
              aria-label={`Show preview ${i + 1}`}
              onClick={() => setCurrent(i)}
              className={`h-1 rounded-full transition-all duration-300 ${i === current ? 'w-4 bg-white' : 'w-1 bg-[#333]'}`}
            />
          ))}
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-black to-transparent pointer-events-none" />
    </div>
  )
}
