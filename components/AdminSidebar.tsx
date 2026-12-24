'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import { BrandMark } from '@/components/BrandArt'
import { BarChartIcon, LogoutIcon } from '@/components/Icons'
import { logout, getUsername } from '@/lib/storage'

export { ADMIN_NAV } from '@/lib/admin-navigation'
import { ADMIN_NAV, isAdminDestinationActive } from '@/lib/admin-navigation'

export function AdminNavLink({ href, label, icon: Icon, isActive, onClick }: {
  href: string; label: string; icon: typeof BarChartIcon; isActive: boolean; onClick?: () => void
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
      className={`
        admin-nav-link flex items-center gap-3 min-h-11 px-3 rounded-lg text-[0.85rem] transition-colors duration-150
        ${isActive ? 'bg-white text-black font-medium' : 'text-[#a3a3a3] hover:text-white hover:bg-white/[0.05]'}
      `}
    >
      <Icon size={16} className={isActive ? 'text-black' : ''} />
      <span>{label}</span>
    </Link>
  )
}

export default function AdminSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const [username, setUsername] = useState('')

  useEffect(() => {
    setUsername(getUsername() || 'voidhub')
  }, [])

  const handleLogout = () => {
    logout()
    router.push('/admin')
  }

  return (
    <aside className="admin-sidebar hidden lg:flex">
      <Link href="/admin/dashboard" className="workspace-logo">
        <BrandMark /><span>VoidHub</span><small>Admin</small>
      </Link>

      <nav className="min-h-0 overflow-y-auto flex-1 px-3 flex flex-col" aria-label="Admin sections">
        {ADMIN_NAV.map(({ group, links }) => (
          <div key={group}>
            <p className="px-3 mb-2 font-gmono text-[0.6rem] uppercase tracking-[0.2em] text-[#999]">{group}</p>
            <div className="flex flex-col gap-0.5">
              {links.map(link => <AdminNavLink key={link.href} {...link} isActive={isAdminDestinationActive(pathname, link.href)} />)}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[#171717] shrink-0">
        <div className="flex items-center gap-3 p-1">
          <span className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center text-xs font-semibold uppercase shrink-0">
            {(username || 'v').slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[0.8rem] text-white truncate">{username}</p>
            <p className="text-[0.68rem] text-silver-mid">Administrator</p>
          </div>
          <button onClick={handleLogout} aria-label="Log out" title="Log out" className="w-8 h-8 flex items-center justify-center rounded-lg text-silver-mid hover:text-white hover:bg-white/[0.06] transition-colors">
            <LogoutIcon size={15} />
          </button>
        </div>
      </div>
    </aside>
  )
}
