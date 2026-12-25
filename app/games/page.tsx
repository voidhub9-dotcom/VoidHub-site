'use client'
import {Recent} from '@/components/LibraryFeed'

import { useState, useEffect, useMemo, useCallback } from 'react'
import Link from 'next/link'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import PageHeader from '@/components/PageHeader'
import { Heart } from 'lucide-react'
import GameCard, { type PublicGame } from '@/components/GameCard'
import GameCardSkeleton from '@/components/GameCardSkeleton'
import GameSheet from '@/components/GameSheet'
import { ToastProvider } from '@/components/Toast'
import { SearchIcon, DiscordIcon, XIcon, GamesIcon, ChevronRightIcon } from '@/components/Icons'

type StatusFilter = 'all' | 'active' | 'outdated' | 'saved'
type Sort = 'featured' | 'newest' | 'name'

export default function GamesPage() {
  const [games, setGames] = useState<PublicGame[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [saved, setSaved] = useState<string[]>([])
  useEffect(() => {
    try {
      const ids = JSON.parse(localStorage.getItem('voidhub-favourites') || '[]')
      if (Array.isArray(ids)) setSaved(ids.filter(id => typeof id === 'string'))
    } catch { /* Storage is optional. */ }
  }, [])
  function toggleSaved(id: string) {
    const next = saved.includes(id) ? saved.filter(value => value !== id) : [...saved, id]
    setSaved(next)
    try { localStorage.setItem('voidhub-favourites', JSON.stringify(next)) } catch { /* Session only. */ }
  }
  const [category, setCategory] = useState('all')
  const [sort, setSort] = useState<Sort>('featured')
  const [open, setOpen] = useState<PublicGame | null>(null)
  const [discordLink, setDiscordLink] = useState('https://discord.gg/YcWcy6AgcN')

  useEffect(() => {
    fetch('/api/public/settings').then(r => r.json()).then(d => d.discord && setDiscordLink(d.discord)).catch(() => {})
    fetch('/api/public/games')
      .then(r => r.json())
      .then((data: PublicGame[]) => {
        const list = Array.isArray(data) ? data : []
        setGames(list)
        // Shareable deep link: /games?game=<id> opens that game straight away
        const id = new URLSearchParams(window.location.search).get('game')
        if (id) setOpen(list.find(g => String(g.id) === id) ?? null)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const openGame = useCallback((g: PublicGame | null) => {
    setOpen(g)
    const url = new URL(window.location.href)
    if (g) url.searchParams.set('game', g.id)
    else url.searchParams.delete('game')
    window.history.replaceState(null, '', url)
  }, [])
  const closeGame = useCallback(() => openGame(null), [openGame])

  const categories = useMemo(
    () => Array.from(new Set(games.map(g => g.category).filter(Boolean))).sort(),
    [games],
  )

  const counts = useMemo(() => ({
    all: games.length,
    saved: games.filter(g => saved.includes(g.id)).length,
    active: games.filter(g => g.status !== 'outdated').length,
    outdated: games.filter(g => g.status === 'outdated').length,
  }), [games, saved])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = games.filter(g =>
      (status === 'all' || (status === 'saved' ? saved.includes(g.id) : status === 'active' ? g.status !== 'outdated' : g.status === 'outdated')) &&
      (category === 'all' || g.category === category) &&
      (!q || g.name?.toLowerCase().includes(q) || g.description?.toLowerCase().includes(q)),
    )
    if(sort==='featured')return list
    return list.sort((a, b) =>
      sort === 'name'
        ? a.name.localeCompare(b.name)
        : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
  }, [games, query, status, category, sort, saved])

  const filtering = query !== '' || status !== 'all' || category !== 'all'
  const clear = () => { setQuery(''); setStatus('all'); setCategory('all') }

  const chip = (active: boolean) =>
    `shrink-0 h-9 px-4 rounded-full text-[0.82rem] transition-colors whitespace-nowrap ${
      active ? 'bg-white text-black' : 'border border-[#262626] text-[#a3a3a3] hover:text-white hover:border-[#444]'
    }`

  return (
    <ToastProvider>
      <div className="min-h-screen bg-black font-display">
        <Navbar />

        <PageHeader
          eyebrow={loading ? 'loading library…' : `${counts.all} ${counts.all === 1 ? 'game' : 'games'} · ${counts.active} working`}
          art="games"
          title="Game library"
          subtitle="Choose a game to see its details and current status."
        >
          <div className="relative w-full max-w-lg">
            <SearchIcon size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8a8a8a]" />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search games…"
              aria-label="Search games"
              className="w-full h-12 pl-11 pr-11 rounded-full bg-[#0a0a0a] border border-[#262626] text-white text-[16px] md:text-sm placeholder:text-[#777] focus:outline-none focus:border-[#6b6b6b] focus:shadow-[0_0_0_4px_rgba(255,255,255,0.05)] transition-all"
            />
            {query && (
              <button onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full text-[#8a8a8a] hover:text-white hover:bg-white/10 transition-colors">
                <XIcon size={15} />
              </button>
            )}
          </div>
        </PageHeader>

        <main className="pb-24">
          <div className="site-width">
            {!query&&status==='all'&&<Recent games={games}/>}
            {/* Filter bar: scrolls sideways on phones, sticks under the nav */}
            {games.length > 0 && (
              <div className="library-filters sticky top-[76px] z-30 -mx-4 px-4 py-3 mb-6 bg-black/85 backdrop-blur-xl border-y border-[#141414] md:rounded-full md:border md:mx-0 md:px-2 md:py-2">
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0 flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {([['all', 'All'], ['saved', 'Saved'], ['active', 'Working'], ['outdated', 'Updating']] as const).map(([key, label]) => (
                      <button key={key} aria-pressed={status === key} onClick={() => setStatus(key)} className={chip(status === key)}>
                        {key === 'saved' && <Heart size={13} className="inline mr-1" />}{label} <span className={status === key ? 'text-black/60' : 'text-[#777]'}>{counts[key]}</span>
                      </button>
                    ))}
                    {categories.length > 1 && <span className="shrink-0 w-px h-5 bg-[#262626] mx-1" />}
                    {categories.length > 1 && categories.map(c => (
                      <button key={c} aria-pressed={category === c} onClick={() => setCategory(category === c ? 'all' : c)} className={chip(category === c)}>{c}</button>
                    ))}
                  </div>
                  <div className="relative shrink-0">
                    <select
                      value={sort}
                      onChange={e => setSort(e.target.value as Sort)}
                      aria-label="Sort games"
                      className="appearance-none h-9 pl-3.5 pr-8 rounded-full bg-[#0a0a0a] border border-[#262626] text-[0.82rem] text-[#d4d4d4] hover:border-[#444] focus:outline-none focus:border-[#6b6b6b] cursor-pointer transition-colors"
                    >
                      <option value="featured">Featured</option>
                      <option value="newest">Newest</option>
                      <option value="name">A–Z</option>
                    </select>
                    <svg className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8a8a8a]" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                  </div>
                </div>
              </div>
            )}

            {loading ? (
              <div className="library-grid">
                {Array.from({ length: 6 }, (_, i) => <GameCardSkeleton key={i} />)}
              </div>
            ) : games.length === 0 ? (
              <div className="mono-card overflow-hidden">
                <div className="absolute inset-0 mono-dots opacity-60" />
                <div className="relative px-6 py-20 flex flex-col items-center text-center">
                  <span className="w-14 h-14 rounded-2xl border border-[#2a2a2a] bg-[#0a0a0a] flex items-center justify-center mb-5">
                    <GamesIcon size={22} className="text-white" />
                  </span>
                  <h2 className="text-2xl font-semibold tracking-tight text-white">No games listed</h2>
                  <p className="mt-2 text-sm text-[#8a8a8a] max-w-sm">
                    Suggest a game in the community.
                  </p>
                  <a href={discordLink} target="_blank" rel="noopener noreferrer" className="btn-white h-11 px-6 mt-7 text-sm">
                    <DiscordIcon size={16} /> Request a game
                  </a>
                </div>
              </div>
            ) : visible.length === 0 ? (
              <div className="mono-card py-16 text-center">
                <SearchIcon size={24} className="mx-auto text-[#444]" />
                <p className="mt-4 text-white">{status === 'saved' && counts.saved === 0 ? 'No saved games yet' : 'No games match that.'}</p>
                <p className="mt-1 text-sm text-[#6b6b6b]">{status === 'saved' && counts.saved === 0 ? 'Tap the heart on a game to save it on this device.' : 'Try another search or clear the filters.'}</p>
                <button onClick={clear} className="btn-outline h-10 px-5 mt-6 text-sm">Clear filters</button>
              </div>
            ) : (
              <>
                {filtering && (
                  <p className="mb-4 font-gmono text-xs text-[#6b6b6b]">
                    {visible.length} {visible.length === 1 ? 'result' : 'results'} ·{' '}
                    <button onClick={clear} className="text-white underline underline-offset-4 decoration-[#444] hover:decoration-white">clear</button>
                  </p>
                )}
                <div className="library-grid">
                  {visible.map(g => <GameCard key={g.id} game={g} onOpen={openGame} saved={saved.includes(g.id)} onSave={() => toggleSaved(g.id)} />)}
                </div>
              </>
            )}

            {games.length > 0 && (
              <div className="mt-16 mono-card p-8 md:p-10 flex flex-col md:flex-row items-center gap-6 text-center md:text-left">
                <div className="flex-1">
                  <h2 className="text-2xl font-semibold tracking-tight text-white">Don&apos;t see your game?</h2>
                  <p className="mt-1.5 text-sm text-[#8a8a8a] max-w-md">The most requested games get built first. Drop yours in the Discord.</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
                  <a href={discordLink} target="_blank" rel="noopener noreferrer" className="btn-white h-11 px-6 text-sm">
                    <DiscordIcon size={16} /> Request a game
                  </a>
                  <Link href="/status" className="btn-outline h-11 px-6 text-sm">Script status <ChevronRightIcon size={14} /></Link>
                </div>
              </div>
            )}
          </div>
        </main>

        <Footer />
        <GameSheet game={open} onClose={closeGame} />
      </div>
    </ToastProvider>
  )
}
