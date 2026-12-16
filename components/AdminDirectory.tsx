'use client'

import { useState } from 'react'
import Link from 'next/link'
import { SearchIcon, ChevronRightIcon, XIcon } from '@/components/Icons'
import { ADMIN_NAV } from '@/lib/admin-navigation'

export default function AdminDirectory() {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const groups = ADMIN_NAV.map(group => ({ ...group, links: group.links.filter(link =>
    link.href !== '/admin/dashboard' &&
    `${group.group} ${link.label} ${link.description} ${link.shortcuts?.map(s => s.label).join(' ') ?? ''}`.toLowerCase().includes(needle),
  ) })).filter(group => group.links.length)

  return (
    <section id="workspace" className="scroll-mt-32 lg:scroll-mt-24 mb-8" aria-labelledby="workspace-title">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <h2 id="workspace-title" className="text-xl font-semibold tracking-tight text-white">Your workspace</h2>
          <p className="mt-1 text-sm text-[#999]">Every section in one place. Find a tool or jump straight in.</p>
        </div>
        <div className="relative w-full sm:w-72 shrink-0">
          <SearchIcon size={16} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-[#888]" />
          <input type="search" aria-label="Find an admin tool" placeholder="Find a tool or setting…" value={query} onChange={e => setQuery(e.target.value)}
            className="w-full h-11 rounded-xl border border-[#303030] bg-[#0a0a0a] pl-10 pr-10 text-base sm:text-sm text-white placeholder:text-[#888]" />
          {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear tool search" className="absolute right-0 top-0 w-11 h-11 flex items-center justify-center text-[#aaa]"><XIcon size={16} /></button>}
        </div>
      </div>
      <div className="admin-tool-groups space-y-6">
        {groups.map(group => (
          <div key={group.group} className="admin-tool-group">
            <h3 className="mb-2.5 font-gmono text-[0.65rem] uppercase tracking-[0.15em] text-[#999]">{group.group}</h3>
            <div className="admin-tool-grid grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {group.links.map(({ href, label, description, icon: Icon, shortcuts }) => (
                <div key={href} className="admin-tool-card rounded-2xl border border-[#242424] bg-[#0a0a0a] transition-colors hover:border-[#555]">
                  <Link href={href} className="admin-tool-link group flex items-start gap-3 p-4 rounded-2xl">
                    <span className="admin-tool-icon w-10 h-10 shrink-0 rounded-xl border border-[#303030] bg-[#141414] flex items-center justify-center text-[#ddd]"><Icon size={18} /></span>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-medium text-white">{label}</span><span className="block mt-1 text-xs text-[#999] leading-relaxed">{description}</span></span>
                    <ChevronRightIcon size={14} className="mt-3 shrink-0 text-[#888] transition-transform group-hover:translate-x-0.5" />
                  </Link>
                  {shortcuts && <div className="flex flex-wrap gap-1 px-4 pb-3 border-t border-[#1c1c1c] pt-2">
                    {shortcuts.map(shortcut => <Link key={shortcut.href} href={shortcut.href} className="inline-flex items-center min-h-10 px-2 text-xs text-[#bbb] rounded-lg hover:text-white hover:bg-white/5">{shortcut.label}<ChevronRightIcon size={12} className="ml-1" /></Link>)}
                  </div>}
                </div>
              ))}
            </div>
          </div>
        ))}
        {groups.length === 0 && <div className="border border-dashed border-[#333] rounded-2xl p-8 text-center" role="status"><p className="text-white">No matching tools</p><p className="mt-2 text-sm text-[#999]">Try “orders”, “branding”, or “passkeys”.</p><button type="button" onClick={() => setQuery('')} className="btn-outline h-11 px-5 mt-4 text-sm">Show all tools</button></div>}
      </div>
    </section>
  )
}
