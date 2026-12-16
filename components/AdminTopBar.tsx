'use client'

import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { isAdminDestinationActive } from '@/lib/admin-navigation'
import { ExternalIcon, LogoutIcon, MenuIcon, XIcon } from '@/components/Icons'
import { ADMIN_NAV, AdminNavLink } from '@/components/AdminSidebar'
import { logout } from '@/lib/storage'

function currentLabel(pathname: string) {
  for (const { group, links } of ADMIN_NAV) {
    const hit = links.find(l => l.href === pathname)
    if (hit) return { group, label: hit.label }
  }
  return { group: 'Admin', label: pathname.split('/').filter(Boolean).pop() ?? 'Admin' }
}

export default function AdminTopBar() {
  const router = useRouter()
  const pathname = usePathname()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { group, label } = currentLabel(pathname)
  const [query, setQuery] = useState('')
  const menuRef = useRef<HTMLDivElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => { setMobileMenuOpen(false); setQuery('') }, [pathname])
  useEffect(() => {
    if (!mobileMenuOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    menuRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false)
      if (event.key !== 'Tab') return
      const controls = menuRef.current?.querySelectorAll<HTMLElement>('a[href],button,input')
      if (!controls?.length) return
      const first = controls[0], last = controls[controls.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKey)
      menuButtonRef.current?.focus()
    }
  }, [mobileMenuOpen])
  const filteredNav = ADMIN_NAV.map(section => ({ ...section, links: section.links.filter(link =>
    `${section.group} ${link.label} ${link.description}`.toLowerCase().includes(query.trim().toLowerCase()),
  ) })).filter(section => section.links.length)

  const handleLogout = () => {
    logout()
    router.push('/admin')
  }

  return (
    <>
      <header className="admin-topbar fixed top-0 right-0 left-0 lg:left-[240px] z-30 bg-black/95 backdrop-blur-xl border-b border-[#171717] font-display">
        <div className="flex items-center justify-between h-[60px] px-4 md:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/admin/dashboard" className="lg:hidden shrink-0">
              <img src="/logo.png" alt="VoidHub" className="w-7 h-7 object-contain" />
            </Link>
            <span className="hidden sm:inline font-gmono text-[0.7rem] text-[#999]">{group}</span>
            <span className="hidden sm:inline text-[#333]">/</span>
            <span className="text-sm text-white capitalize truncate">{label}</span>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/admin/dashboard#workspace" className="inline-flex items-center justify-center min-h-11 px-3 rounded-lg text-xs text-[#ccc] hover:bg-white/5">All tools</Link>
            <div className="hidden sm:block"><a href="/" target="_blank" rel="noopener noreferrer" className="btn-outline h-8 px-3.5 text-xs">
              <ExternalIcon size={13} /><span>Visit site</span>
            </a></div>
            <button
              ref={menuButtonRef}
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              aria-controls="admin-menu"
              className="lg:hidden w-11 h-11 flex items-center justify-center rounded-lg text-[#a3a3a3] hover:text-white hover:bg-white/[0.06] transition-colors"
              aria-label="Open menu"
            >
              <MenuIcon size={20} />
            </button>
          </div>
        </div>
        <nav aria-label="Admin quick navigation" className="lg:hidden grid grid-cols-4 px-3 pb-2 gap-1 border-t border-white/5 pt-1">
          {[{ href: '/admin/dashboard', label: 'Overview' }, { href: '/admin/games', label: 'Games' }, { href: '/admin/shop', label: 'Store' }, { href: '/admin/settings', label: 'Settings' }].map(link => (
            <Link key={link.href} href={link.href} aria-current={isAdminDestinationActive(pathname, link.href) ? 'page' : undefined}
              className={`flex items-center justify-center h-11 rounded-lg text-xs font-medium ${isAdminDestinationActive(pathname, link.href) ? 'bg-white text-black' : 'text-[#aaa] hover:bg-white/5 hover:text-white'}`}>{link.label}</Link>
          ))}
        </nav>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden font-display">
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <div ref={menuRef} id="admin-menu" role="dialog" aria-modal="true" aria-labelledby="admin-menu-title" className="absolute right-0 top-0 bottom-0 w-[min(360px,100vw)] bg-[#050505] border-l border-[#171717] flex flex-col">
            <div className="flex items-center justify-between h-[60px] px-4 border-b border-[#171717]">
              <span className="flex items-center gap-2.5">
                <img src="/logo.png" alt="" className="w-7 h-7 object-contain" />
                <span id="admin-menu-title" className="font-semibold tracking-tight text-white">Admin sections</span>
              </span>
              <button onClick={() => setMobileMenuOpen(false)} className="w-9 h-9 flex items-center justify-center rounded-lg text-[#a3a3a3] hover:text-white" aria-label="Close menu">
                <XIcon size={20} />
              </button>
            </div>
            <div className="px-3 pt-4"><input type="search" aria-label="Search admin sections" placeholder="Find a section…" value={query} onChange={e => setQuery(e.target.value)} className="w-full h-11 rounded-xl border border-[#333] bg-[#0a0a0a] px-3 text-base text-white placeholder:text-[#888]" /></div>
            <nav aria-label="All admin sections" className="flex-1 overflow-y-auto px-3 py-5 flex flex-col gap-6">
              {filteredNav.map(({ group: g, links }) => (
                <div key={g}>
                  <p className="px-3 mb-2 font-gmono text-[0.6rem] uppercase tracking-[0.2em] text-[#999]">{g}</p>
                  <div className="flex flex-col gap-0.5">
                    {links.map(link => (
                      <AdminNavLink key={link.href} {...link} isActive={isAdminDestinationActive(pathname, link.href)} onClick={() => setMobileMenuOpen(false)} />
                    ))}
                  </div>
                </div>
              ))}
              {filteredNav.length === 0 && <p className="px-3 text-sm text-[#999]" role="status">No matching sections.</p>}
            </nav>
            <div className="p-3 border-t border-[#171717] flex flex-col gap-1">
              <a href="/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 h-10 px-3 rounded-lg text-sm text-[#8a8a8a] hover:text-white hover:bg-white/[0.05]">
                <ExternalIcon size={16} /><span>Visit site</span>
              </a>
              <button onClick={handleLogout} className="flex items-center gap-3 h-10 px-3 rounded-lg text-sm text-[#8a8a8a] hover:text-white hover:bg-white/[0.05]">
                <LogoutIcon size={16} /><span>Log out</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
