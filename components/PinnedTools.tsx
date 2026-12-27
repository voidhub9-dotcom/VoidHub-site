'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Pin, Check, SlidersHorizontal } from 'lucide-react'
import { ADMIN_NAV } from '@/lib/admin-navigation'
const tools = ADMIN_NAV.flatMap((g) => g.links).filter((item) => item.href !== '/admin/dashboard')
const key = 'vh-admin-pins-v1'
export default function PinnedTools() {
  const [pins, setPins] = useState(['/admin/games', '/admin/activity', '/admin/settings'])
  const [editing, setEditing] = useState(false)
  const [temporary, setTemporary] = useState(false)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null')
      if (Array.isArray(saved)) setPins(saved.filter((x) => tools.some((t) => t.href === x)))
    } catch {
      setTemporary(true)
    }
  }, [])
  function toggle(href: string) {
    const next = pins.includes(href) ? pins.filter((x) => x !== href) : [...pins, href]
    setPins(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      setTemporary(true)
    }
  }
  return (
    <section aria-label="Pinned tools" className="my-5">
      <div className="flex items-center justify-between mb-1">
        <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
          <Pin size={15} />
          Pinned tools
        </h2>
        <button
          type="button"
          aria-expanded={editing}
          aria-controls="pin-options"
          className="inline-flex items-center gap-2 h-11 text-sm text-zinc-300"
          onClick={() => setEditing(!editing)}
        >
          {editing ? (
            <>
              <Check size={15} />
              Done
            </>
          ) : (
            <>
              <SlidersHorizontal size={15} />
              Edit pins
            </>
          )}
        </button>
      </div>
      <div id="pin-options">
        {editing && <p className="text-xs text-zinc-400 mb-3">Select the tools you want on this device.</p>}
        {temporary && (
          <p role="status" className="text-sm text-amber-200">
            Changes only last until you leave this page.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {tools
            .filter((t) => editing || pins.includes(t.href))
            .map(({ href, label, icon: Icon }) => {
              const style =
                'inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 min-h-11 text-sm hover:border-white/40 aria-pressed:bg-white aria-pressed:text-black'
              return editing ? (
                <button
                  type="button"
                  className={style}
                  key={href}
                  aria-pressed={pins.includes(href)}
                  onClick={() => toggle(href)}
                >
                  {pins.includes(href) ? <Check size={15} /> : <Icon size={15} />}
                  {label}
                </button>
              ) : (
                <Link prefetch={false} className={style} href={href} key={href}>
                  <Icon size={15} />
                  {label}
                </Link>
              )
            })}
        </div>
      </div>
    </section>
  )
}
