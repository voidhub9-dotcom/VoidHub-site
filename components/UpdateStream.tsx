'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Heart, ArrowRight, Search, RefreshCw, Gamepad2, FileText } from 'lucide-react'
import useSWR from 'swr'
import { placeIdOf, useRobloxInfo } from '@/lib/roblox-info'
import type { PublicGame } from '@/components/GameCard'

const timestamp = (g: PublicGame) => Date.parse(g.updatedAt) || Date.parse(g.createdAt) || 0
function ordered(games: PublicGame[]) {
  return [...games].sort((a, b) => timestamp(b) - timestamp(a))
}
function Entry({ game, saved, toggle }: { game: PublicGame; saved?: boolean; toggle?: () => void }) {
  const info = useRobloxInfo(placeIdOf(game))
  const src = info?.thumbnail || game.thumbnail
  const time = timestamp(game)
  const updating = game.status === 'outdated'
  return (
    <div className="flex items-center rounded-2xl border border-white/10 bg-white/[.035] hover:bg-white/[.07] transition-colors">
      <Link
        href={'/games/' + encodeURIComponent(game.id)}
        className="flex flex-1 items-center min-w-0 p-3 gap-3"
      >
        {src ? (
          <img src={src} alt="" loading="lazy" className="w-12 h-12 shrink-0 rounded-xl object-cover" />
        ) : (
          <Gamepad2 className="shrink-0" />
        )}
        <div className="min-w-0">
          <strong className="block text-sm font-semibold leading-snug break-words">{game.name}</strong>
          <div className="mt-1 flex flex-wrap gap-x-2 items-center text-xs text-zinc-400">
            <span className={updating ? 'text-amber-300' : 'text-emerald-300'}>
              {updating ? 'Updating' : 'Working'}
            </span>
            {time > 0 && (
              <time dateTime={new Date(time).toISOString()}>
                {new Date(time).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </time>
            )}
          </div>
        </div>
        {!toggle && <ArrowRight size={16} className="ml-auto shrink-0 text-zinc-400" />}
      </Link>
      {toggle && (
        <button
          type="button"
          aria-pressed={saved}
          aria-label={'Save ' + game.name}
          onClick={toggle}
          className="mr-1 h-11 w-11 shrink-0 grid place-items-center rounded-xl text-zinc-400 hover:bg-white/10 aria-pressed:text-white"
        >
          <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
        </button>
      )}
    </div>
  )
}
export function LatestChanges({ games }: { games: PublicGame[] }) {
  if (!games.length) return null
  return (
    <section className="site-width py-8" aria-labelledby="latest-changes">
      <div className="flex flex-wrap items-center justify-between mb-4 gap-2">
        <h2 id="latest-changes" className="text-2xl font-semibold tracking-tight">
          Latest changes
        </h2>
        <Link href="/updates" className="text-link text-sm">
          All updates <ArrowRight size={16} />
        </Link>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {ordered(games)
          .slice(0, 3)
          .map((g) => (
            <Entry game={g} key={g.id} />
          ))}
      </div>
    </section>
  )
}
const storageKey = 'voidhub-favourites'
async function read(path: string) {
  const response = await fetch(path)
  if (!response.ok) throw Error()
  const value = await response.json()
  if (path.endsWith('/games') && !Array.isArray(value)) throw Error()
  return value
}
export function UpdateStream() {
  const config = { refreshInterval: 120000, errorRetryCount: 2, dedupingInterval: 10000 }
  const feed = useSWR<PublicGame[]>('/api/public/games', read, config)
  const notes = useSWR<{ notes: string }>('/api/public/content', read, config)
  const [saved, setSaved] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All')
  const [temporary, setTemporary] = useState(false)
  useEffect(() => {
    function sync() {
      try {
        const items = JSON.parse(localStorage.getItem(storageKey) || '[]')
        if (Array.isArray(items)) setSaved(items.map(String))
      } catch {
        setTemporary(true)
      }
    }
    sync()
    function onStorage(e: StorageEvent) {
      if (!e.key || e.key === storageKey) sync()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  function toggle(id: string) {
    const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id]
    setSaved(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      setTemporary(true)
    }
  }
  const games = ordered(feed.data || [])
  const matching = games.filter((g) =>
    (g.name + ' ' + g.category).toLowerCase().includes(query.trim().toLowerCase()),
  )
  const groups: Record<string, PublicGame[]> = {
    All: matching,
    Saved: matching.filter((g) => saved.includes(String(g.id))),
    Updating: matching.filter((g) => g.status === 'outdated'),
  }
  const busy = feed.isValidating || notes.isValidating
  return (
    <>
      {notes.data?.notes && (
        <article className="rounded-2xl bg-gradient-to-br from-zinc-800 to-zinc-950 border border-white/15 p-5 mb-7">
          <h2 className="flex items-center gap-2 text-lg font-semibold mb-3">
            <FileText size={18} />
            Release notes
          </h2>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-200">
            {notes.data.notes}
          </p>
        </article>
      )}
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="text-2xl tracking-tight font-semibold">Game updates</h2>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            void feed.mutate()
            void notes.mutate()
          }}
          className="inline-flex gap-2 items-center h-11 text-sm text-zinc-300 disabled:opacity-60"
        >
          <RefreshCw size={15} className={busy ? 'motion-safe:animate-spin' : ''} />
          Refresh
        </button>
      </div>
      {(feed.error || notes.error) && (
        <p role="status" className="text-sm text-amber-200 mb-4">
          {feed.error ? 'Game updates' : 'Release notes'} couldn’t refresh. Try again shortly.
        </p>
      )}
      <label className="flex items-center gap-3 h-12 px-4 bg-white/5 border border-white/10 rounded-xl focus-within:border-white/60">
        <Search size={18} className="text-zinc-400" />
        <input
          type="search"
          aria-label="Search updates"
          placeholder="Search games or categories"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-w-0 flex-1 text-base bg-transparent outline-none"
        />
      </label>
      <div className="flex gap-1 flex-wrap my-4">
        {Object.entries(groups).map(([key, items]) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === filter}
            onClick={() => setFilter(key)}
            className="rounded-full px-3 h-11 text-xs font-medium text-zinc-300 aria-pressed:bg-white aria-pressed:text-black"
          >
            {key} <span className="opacity-75">{items.length}</span>
          </button>
        ))}
      </div>
      {temporary && <p role="status">Saved changes only last until you leave this page.</p>}
      {!feed.data && !feed.error ? (
        <p role="status">Loading updates…</p>
      ) : groups[filter].length ? (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {groups[filter].map((g) => (
            <Entry
              key={g.id}
              game={g}
              saved={saved.includes(String(g.id))}
              toggle={() => toggle(String(g.id))}
            />
          ))}
        </div>
      ) : (
        feed.data && (
          <div
            className="p-6 rounded-xl border border-white/10 text-center text-sm text-zinc-300"
            role="status"
          >
            {query
              ? 'No games match this search.'
              : filter === 'Saved'
                ? 'Tap a heart in All to follow a game here.'
                : filter === 'Updating'
                  ? 'No games are currently updating.'
                  : 'No updates yet.'}
            {(filter !== 'All' || query) && (
              <button
                className="block mx-auto h-11 underline text-white"
                onClick={() => {
                  setFilter('All')
                  setQuery('')
                }}
              >
                Show all games
              </button>
            )}
          </div>
        )
      )}
    </>
  )
}
