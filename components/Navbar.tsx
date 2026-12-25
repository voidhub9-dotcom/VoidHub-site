'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowUpRight, BookOpen, ChevronRight, CircleHelp, Gamepad2, House, KeyRound, Menu, ShoppingBag, Activity, Info, X } from 'lucide-react'
import { DiscordIcon } from '@/components/Icons'
import { BrandMark } from '@/components/BrandArt'
import PublicMotion from '@/components/PublicMotion'
import { fetchPublicSettings } from '@/lib/public-settings'
import { getDiscordLink } from '@/lib/storage'

const mainLinks = [
  { href: '/', label: 'Home', icon: House },
  { href: '/games', label: 'Games', icon: Gamepad2 },
  { href: '/shop', label: 'Store', icon: ShoppingBag },
  { href: '/status', label: 'Status', icon: Activity },
]
const moreLinks = [
  { href: '/faq', label: 'FAQ', icon: CircleHelp },
  { href: '/about', label: 'About', icon: Info },
]
const extraLinks = [...moreLinks, {href:'/updates',label:'Updates',icon:Activity}, { href: '/developers', label: 'Public API', icon: BookOpen }]

export default function Navbar() {
  const pathname = usePathname()
  const dialog = useRef<HTMLDialogElement>(null)
  const [discord, setDiscord] = useState('https://discord.gg/YcWcy6AgcN')
  const [brand, setBrand] = useState({ name: 'VoidHub', logo: '' })
  const [open, setOpen] = useState(false)

  useEffect(() => {
    fetchPublicSettings().then(r => r.json()).then(data => {
      if (data.discord) setDiscord(data.discord)
      setBrand({ name: data.links?.siteName || 'VoidHub', logo: data.links?.logoUrl?.trim() || '' })
    }).catch(() => setDiscord(getDiscordLink()))
  }, [])

  useEffect(() => {
    const close = () => dialog.current?.close()
    const desktop = window.matchMedia('(min-width: 1024px)')
    close()
    desktop.addEventListener('change', close)
    return () => desktop.removeEventListener('change', close)
  }, [pathname])

  const current = (url: string) => pathname === url || (url !== '/' && pathname.startsWith(url + '/'))
  return (
    <>
      <PublicMotion />
      <header className="site-header">
        <div className="site-width site-header-inner">
          <Link href="/" className="wordmark" aria-label={brand.name + ' home'}>
            <BrandMark src={brand.logo} /><span>{brand.name}</span>
          </Link>
          <nav className="site-links" aria-label="Main">
            {[...mainLinks, ...moreLinks].map(({label, href}) =>
              <Link key={href} href={href} aria-current={current(href) ? 'page' : undefined}>{label}</Link>
            )}
          </nav>
          <div className="header-actions">
            <a href={discord} target="_blank" rel="noopener noreferrer" aria-label="Discord" className="discord-nav">
              <DiscordIcon size={19} /><span>Discord</span>
            </a>
            <Link href="/getkey" className="btn-white" aria-current={current('/getkey') ? 'page' : undefined}>
              <KeyRound size={15} /> Get key
            </Link>
          </div>
        </div>
      </header>
      <nav id="mobile-tabbar" aria-label="Mobile">
        {mainLinks.map(({href, label, icon: Icon}) => (
          <Link key={href} href={href} aria-current={current(href) ? 'page' : undefined}>
            <Icon size={20} />{label}
          </Link>
        ))}
        <button type="button" aria-expanded={open} aria-controls="mobile-menu"
          data-active={extraLinks.some(link => current(link.href))} onClick={() => {
            dialog.current?.showModal()
            setOpen(true)
          }}>
          <Menu size={20} />More
        </button>
      </nav>
      <dialog ref={dialog} id="mobile-menu" aria-labelledby="mobile-menu-title" className="site-menu"
        onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}
        onClose={() => setOpen(false)}>
        <div>
          <div className="flex justify-between items-center mb-2">
            <h2 id="mobile-menu-title" className="text-xl font-semibold tracking-tight">More</h2>
            <button aria-label="Close menu" className="p-3" onClick={() => dialog.current?.close()}><X size={20} /></button>
          </div>
          {[{href:'/getkey', label:'Get key', icon: KeyRound}, ...extraLinks].map(({label, href, icon: Icon}) =>
            <Link href={href} key={href} onClick={() => dialog.current?.close()} aria-current={current(href) ? 'page' : undefined}>
              <Icon size={19}/>{label}<ChevronRight size={16}/>
            </Link>
          )}
          <a href={discord} target="_blank" rel="noopener noreferrer" onClick={() => dialog.current?.close()}>
            <DiscordIcon size={19} />Join Discord<ArrowUpRight size={16} />
          </a>
        </div>
      </dialog>
    </>
  )
}
