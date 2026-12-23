'use client'

import { fetchPublicSettings } from '@/lib/public-settings'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import PublicMotion from '@/components/PublicMotion'
import { usePathname } from 'next/navigation'
import { HomeIcon, GamesIcon, AboutIcon, DiscordIcon, MenuIcon, XIcon, ActivityIcon, HelpIcon, ChevronRightIcon, ShopIcon, KeyIcon } from '@/components/Icons'
import { getDiscordLink } from '@/lib/storage'

const navLinks = [
  { href: '/', label: 'home' },
  { href: '/games', label: 'games' },
  { href: '/shop', label: 'store' },
  { href: '/getkey', label: 'get key' },
  { href: '/status', label: 'status' },
  { href: '/faq', label: 'faq' },
  { href: '/about', label: 'about' },
]

// Primary tabs live in the mobile bottom bar; the "More" sheet holds the rest.
const tabBarLinks = [
  { href: '/', label: 'Home', icon: HomeIcon },
  { href: '/games', label: 'Games', icon: GamesIcon },
  { href: '/shop', label: 'Store', icon: ShopIcon },
  { href: '/status', label: 'Status', icon: ActivityIcon },
]
const moreSheetLinks = [
  { href: '/getkey', label: 'Get Key', icon: KeyIcon },
  { href: '/faq', label: 'FAQ', icon: HelpIcon },
  { href: '/about', label: 'About', icon: AboutIcon },
]

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [discordLink, setDiscordLink] = useState('https://discord.gg/YcWcy6AgcN')
  const [siteName, setSiteName] = useState('VoidHub')
  const [logoUrl, setLogoUrl] = useState('')
  const pathname = usePathname()

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10)
    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    fetchPublicSettings()
      .then(r => r.json())
      .then(data => {
        if (data.discord) setDiscordLink(data.discord)
        if (data.links?.siteName) setSiteName(data.links.siteName)
        if (data.links?.logoUrl) setLogoUrl(data.links.logoUrl)
      })
      .catch(() => setDiscordLink(getDiscordLink()))
  }, [])

  useEffect(() => {
    setIsMobileMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? 'hidden' : ''
    if (!isMobileMenuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileMenuOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKey)
    }
  }, [isMobileMenuOpen])

  const isMoreActive = isMobileMenuOpen || moreSheetLinks.some(l => l.href === pathname)

  return (
    <>
      <PublicMotion />
      <div className="fixed top-0 left-0 right-0 h-24 z-40 pointer-events-none bg-gradient-to-b from-black via-black/85 to-transparent" />
      <nav className="fixed top-0 left-0 right-0 z-50 px-3 md:px-4 pt-3">
        <div
          className={`
            max-w-5xl mx-auto h-14 md:h-[58px] pl-4 pr-2 md:pl-5 md:pr-2.5
            flex items-center justify-between
            rounded-full border backdrop-blur-xl transition-all duration-300
            ${isScrolled
              ? 'bg-black-deep/85 border-border-mid shadow-[0_10px_40px_-12px_rgba(0,0,0,0.8)]'
              : 'bg-black-deep/50 border-border-dim'}
          `}
        >
          <Link href="/" aria-label="VoidHub home" className="flex items-center gap-2.5 shrink-0">
            <img src={logoUrl.trim() || '/logo.png'} alt="" className="w-8 h-8 object-contain drop-shadow-[0_0_10px_rgba(255,255,255,0.25)]" />
            <span className="hidden sm:inline font-display font-semibold text-[1.05rem] tracking-tight">
              {siteName === 'VoidHub' ? <>Void<span className="text-glow">Hub</span></> : <span className="text-glow">{siteName}</span>}
            </span>
          </Link>

          <div className="hidden lg:flex items-center gap-1">
            {navLinks.map(link => {
              const isActive = pathname === link.href
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`
                    relative px-2 lg:px-4 py-2 text-sm font-body lowercase whitespace-nowrap transition-colors duration-200
                    ${isActive ? 'text-white' : 'text-silver-mid hover:text-white'}
                  `}
                >
                  {link.label}
                  {isActive && (
                    <span className="absolute left-1/2 -translate-x-1/2 -bottom-[3px] w-6 h-[2px] rounded-full bg-white" />
                  )}
                </Link>
              )
            })}
            <a
              href={discordLink}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2 lg:px-4 py-2 text-sm font-body lowercase whitespace-nowrap text-silver-mid hover:text-white transition-colors"
            >
              discord
            </a>
          </div>

          <div className="flex lg:hidden items-center gap-1" aria-label="Quick navigation">
            {[{ href: '/games', label: 'Games' }, { href: '/getkey', label: 'Get Key' }, { href: '/shop', label: 'Store' }].map(link => (
              <Link key={link.href} href={link.href} aria-current={pathname === link.href ? "page" : undefined}
                className={`inline-flex items-center justify-center min-h-11 px-3 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${pathname === link.href ? "bg-white text-black" : "text-silver-light hover:bg-white/10 hover:text-white"}`}>
                {link.label}
              </Link>
            ))}
          </div>

          <div className="hidden lg:block">
          <Link href="/#get" className="btn-white h-9 md:h-10 px-4 md:px-5 text-sm lowercase whitespace-nowrap shrink-0">
            <span>get script</span>
            <ChevronRightIcon size={15} />
          </Link>
          </div>
        </div>
      </nav>

      {/* Mobile bottom tab bar */}
      <div
        id="mobile-tabbar"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-black-deep/95 backdrop-blur-xl border-t border-border-dim"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-5 h-16">
          {tabBarLinks.map(link => {
            const Icon = link.icon
            const isActive = pathname === link.href
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative flex flex-col items-center justify-center gap-1 transition-colors duration-200 ${
                  isActive ? 'text-white' : 'text-silver-muted active:text-silver-light'
                }`}
              >
                <Icon size={20} />
                <span className="font-body text-[0.65rem]">{link.label}</span>
                {isActive && <span className="absolute top-0 w-8 h-0.5 rounded-full bg-white" />}
              </Link>
            )
          })}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-more-drawer"
            className={`relative flex flex-col items-center justify-center gap-1 transition-colors duration-200 ${
              isMoreActive ? 'text-white' : 'text-silver-muted active:text-silver-light'
            }`}
          >
            <MenuIcon size={20} />
            <span className="font-body text-[0.65rem]">More</span>
            {isMoreActive && <span className="absolute top-0 w-8 h-0.5 rounded-full bg-white" />}
          </button>
        </div>
      </div>

      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="sheet-backdrop absolute inset-0 bg-black/85 backdrop-blur-md" onClick={() => setIsMobileMenuOpen(false)} />
          <div
            id="mobile-more-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="More navigation"
            className="drawer-panel absolute right-0 top-0 bottom-0 w-[min(280px,85vw)] bg-black-surface border-l border-border-dim"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-border-dim">
              <span className="font-gmono text-[0.68rem] uppercase tracking-[0.2em] text-silver-muted">More</span>
              <button type="button" onClick={() => setIsMobileMenuOpen(false)} className="w-10 h-10 flex items-center justify-center rounded-full text-silver-mid hover:text-white hover:bg-white/10 transition-colors" aria-label="Close menu">
                <XIcon size={20} />
              </button>
            </div>
            <div className="flex flex-col px-4 py-4 gap-1.5">
              {moreSheetLinks.map(link => {
                const Icon = link.icon
                const isActive = pathname === link.href
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center gap-4 px-4 py-3.5 rounded-xl text-base font-body transition-all duration-200 ${
                      isActive ? 'bg-white text-black font-medium' : 'text-silver-mid hover:bg-black-hover hover:text-white'
                    }`}
                  >
                    <Icon size={20} />
                    <span>{link.label}</span>
                  </Link>
                )
              })}
              <div className="h-px bg-border-dim my-3" />
              <a
                href={discordLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center gap-4 px-4 py-3.5 rounded-xl text-base font-body text-silver-mid transition-all duration-200 hover:bg-black-hover hover:text-white"
              >
                <DiscordIcon size={20} />
                <span>Join Discord</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
