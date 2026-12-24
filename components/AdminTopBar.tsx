'use client'

import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ChevronRight, LogOut, Menu, Search, X, LayoutGrid } from 'lucide-react'
import { BrandMark } from '@/components/BrandArt'
import { ADMIN_NAV, isAdminDestinationActive } from '@/lib/admin-navigation'
import { AdminNavLink } from '@/components/AdminSidebar'
import { logout } from '@/lib/storage'

const quickNav = ['/admin/dashboard', '/admin/games', '/admin/shop', '/admin/settings']
const allLinks = ADMIN_NAV.flatMap(group => group.links)

export default function AdminTopBar() {
  const router = useRouter()
  const pathname = usePathname()
  const modal = useRef<HTMLDialogElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const section = ADMIN_NAV.find(s => s.links.some(item => item.href === pathname))
  const active = allLinks.find(item => item.href === pathname)
  const matches = ADMIN_NAV.map(group => ({
    ...group, links: group.links.filter(item =>
      [group.group, item.label, item.description, ...(item.shortcuts || []).map(link => link.label)]
        .join(' ').toLowerCase().includes(query.trim().toLowerCase())),
  })).filter(group => group.links.length)

  const showMenu = () => {
    modal.current?.showModal()
    setOpen(true)
    search.current?.focus()
  }

  useEffect(() => {
    modal.current?.close()
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !event.shiftKey) {
        if (document.querySelector('[role="dialog"][aria-modal="true"]')) return
        event.preventDefault()
        showMenu()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [pathname])

  return (
    <>
      <header className="admin-topbar">
        <div className="workspace-bar">
          <Link href="/admin/dashboard" aria-label="Dashboard" className="lg:hidden"><BrandMark /></Link>
          <span className="workspace-path">
            <span>{section?.group || 'Admin'}</span><ChevronRight size={14} />
            <strong>{active?.label || 'Workspace'}</strong>
          </span>
          <button className="admin-finder" type="button" onClick={showMenu}
            aria-controls="admin-menu" aria-expanded={open} aria-label="Find a section">
            <Search size={16} /><span>Find a section</span><kbd>⌘ K</kbd>
          </button>
          <Link href="/admin/dashboard#workspace" className="workspace-tools"><LayoutGrid size={16} />All tools</Link>
          <a href="/" target="_blank" rel="noopener noreferrer" className="workspace-site">Visit site <ArrowUpRight size={16} /></a>
          <button className="workspace-menu-trigger" aria-label="Open menu" type="button" aria-expanded={open}
            aria-controls="admin-menu" onClick={showMenu}><Menu size={20}/></button>
        </div>
        <nav aria-label="Admin quick navigation" className="workspace-tabs">
          {quickNav.map(href => {
            const item = allLinks.find(link => link.href === href)!
            const active = isAdminDestinationActive(pathname, href) || (href === '/admin/shop' && pathname === '/admin/shop/orders')
            return <Link key={href} href={href} aria-current={active ? 'page' : undefined}>
              <item.icon size={16} />{href === '/admin/shop' ? 'Store' : href === '/admin/dashboard' ? 'Overview' : item.label}
            </Link>
          })}
        </nav>
      </header>
      <dialog ref={modal} id="admin-menu" aria-label="Admin sections"
        onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}
        onClose={() => { setOpen(false); setQuery('') }}>
        <div className="finder-body">
          <div className="finder-input">
            <Search size={20} />
            <input type="search" ref={search} aria-label="Search admin sections" placeholder="Find a section…"
              value={query} onChange={e => setQuery(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && matches[0]) {
                  router.push(matches[0].links[0].href)
                  modal.current?.close()
                }
              }} />
            <button type="button" aria-label="Close menu" onClick={() => modal.current?.close()}><X size={20} /></button>
          </div>
          <nav aria-label="All admin sections">
            {matches.map(group => (
              <div key={group.group}>
                <p>{group.group}</p>
                {group.links.map(link => <AdminNavLink key={link.href} {...link}
                  isActive={isAdminDestinationActive(pathname, link.href)} onClick={() => modal.current?.close()} />)}
              </div>
            ))}
            {!matches.length && <p className="px-4 py-10 text-center text-silver-mid" role="status">No matching sections.</p>}
          </nav>
          <div className="finder-actions">
            <a href="/" target="_blank" rel="noopener noreferrer">Visit site <ArrowUpRight size={16} /></a>
            <button type="button" onClick={() => { modal.current?.close(); logout(); router.push('/admin') }}><LogOut size={16} />Log out</button>
          </div>
        </div>
      </dialog>
    </>
  )
}
