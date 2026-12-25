'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import './analytics.css'
import './admin.css'
import AdminTopBar from '@/components/AdminTopBar'
import AdminSidebar from '@/components/AdminSidebar'
import { ToastProvider } from '@/components/Toast'
import { STORAGE_KEYS } from '@/lib/storage'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [loading, setLoading] = useState(true)
  const [authed, setAuthed] = useState(false)

  useEffect(() => {
    localStorage.removeItem(STORAGE_KEYS.PASSWORD)
    // Skip auth check on login page
    if (pathname === '/admin') {
      setLoading(false)
      return
    }

    let active = true
    const check = async () => {
      const response = await fetch('/api/admin/auth', {cache:'no-store'}).catch(() => null)
      if (!active) return
      setAuthed(!!response?.ok)
      if (!response?.ok) router.replace('/admin')
      setLoading(false)
    }
    void check()
    window.addEventListener('focus',check)
    return () => { active = false; window.removeEventListener('focus',check) }
  }, [pathname, router])

  // Login page
  if (pathname === '/admin') {
    return <>{children}</>
  }

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-white/30 border-t-white rounded-full animate-spin" />
      </div>
    )
  }

  // Not authenticated
  if (!authed) {
    return null
  }

  return (
    <ToastProvider>
      <div className="admin-shell">
        <AdminTopBar />
        <AdminSidebar />
        <main className="admin-main">
          <div className="admin-content">{children}</div>
        </main>
      </div>
    </ToastProvider>
  )
}
