'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { ArrowUpRight, ChevronRight, Clock3, Users } from 'lucide-react'
import { compact, useRobloxInfo, placeIdOf } from '@/lib/roblox-info'
import { StatusPill, type PublicGame } from './GameCard'
import Navbar from './Navbar'
import Footer from './Footer'
import PageHeader from './PageHeader'

const key = 'vh-recent-games'
function recent(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(ids) ? ids : []
  } catch {
    return []
  }
}
export function recordGame(id: string) {
  try {
    localStorage.setItem(key, JSON.stringify([id, ...recent().filter((s) => s !== id)].slice(0, 5)))
    window.dispatchEvent(new Event(key))
  } catch {}
}
const href = (g: PublicGame) => '/games/' + encodeURIComponent(g.id)
function date(g: PublicGame) {
  const at = Date.parse(g.updatedAt || g.createdAt)
  return Number.isFinite(at)
    ? new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : ''
}
function Tile({ game: g }: { game: PublicGame }) {
  const info = useRobloxInfo(placeIdOf(g))
  return (
    <Link className="feed-tile" href={href(g)}>
      <img src={info?.thumbnail || g.thumbnail || undefined} alt="" loading="lazy" />
      <span className="min-w-0">
        <strong className="block truncate">{g.name}</strong>
        <small className="text-zinc-400">{date(g)}</small>
      </span>
      <ChevronRight size={16} className="ml-auto shrink-0" />
    </Link>
  )
}
export function Recent({ games }: { games: PublicGame[] }) {
  const [ids, set] = useState<string[]>([])
  useEffect(() => {
    const update = () => set(recent())
    update()
    window.addEventListener(key, update)
    return () => window.removeEventListener(key, update)
  }, [])
  const entries = ids.flatMap((id) => games.filter((g) => String(g.id) === id))
  if (!entries.length) return null
  return (
    <section className="mb-6">
      <div className="flex items-center gap-2 text-sm mb-3">
        <Clock3 size={16} /> Recently viewed
        <button
          className="ml-auto text-zinc-400"
          onClick={() => {
            set([])
            try {
              localStorage.removeItem(key)
            } catch {}
          }}
        >
          Clear
        </button>
      </div>
      <div className="flex overflow-x-auto gap-3">
        {entries.map((g) => (
          <Tile key={g.id} game={g} />
        ))}
      </div>
    </section>
  )
}
async function read(path: string) {
  const r = await fetch(path)
  if (!r.ok) throw Error()
  return r.json()
}
export function Community() {
  const { data } = useSWR('/api/public/community', read)
  if (!data?.url) return null
  return (
    <a className="feed-tile mt-5" href={data.url} target="_blank" rel="noreferrer">
      <Users size={20} />
      <span>
        Join Discord{' '}
        {typeof data.online === 'number' && (
          <small className="block text-zinc-400">
            {data.online.toLocaleString()} online · {data.members?.toLocaleString()} members
          </small>
        )}
      </span>
      <ArrowUpRight size={18} className="ml-auto" />
    </a>
  )
}
export function Feed({ id }: { id?: string }) {
  const { data, error } = useSWR<PublicGame[]>('/api/public/games', read)
  const { data: content } = useSWR('/api/public/content', read)
  const games = Array.isArray(data) ? data : []
  const g = games.find((game) => String(game.id) === id)
  const info = useRobloxInfo(g ? placeIdOf(g) : undefined)
  useEffect(() => {
    if (g) recordGame(String(g.id))
  }, [g])
  const list = id
    ? games.filter((game) => game !== g).slice(0, 6)
    : [...games].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  return (
    <div className="min-h-screen bg-black font-display">
      <Navbar />
      {!id && (
        <PageHeader
          eyebrow="Changelog"
          title="Latest updates"
          subtitle="Release notes and recent changes to the game library."
        />
      )}
      <main
        className="site-width pb-24"
        style={id ? { paddingTop: 'calc(var(--header-height) + 32px)' } : {}}
      >
        {id && (
          <Link className="text-zinc-400 inline-block mb-5" href="/games">
            ← Game library
          </Link>
        )}
        {error || !data || (id && !g) ? (
          <p className="my-12">
            {error ? 'Library unavailable. Try again shortly.' : !data ? 'Loading…' : 'Game unavailable.'}
          </p>
        ) : (
          <>
            {g ? (
              <article className="feed-hero">
                <img
                  className="feed-art"
                  src={info?.banner || info?.thumbnail || g.thumbnail || undefined}
                  alt=""
                />
                <div className="relative p-6 md:p-12 max-w-2xl">
                  <img
                    className="w-24 rounded-3xl shadow-xl mb-6"
                    src={info?.thumbnail || g.thumbnail || undefined}
                    alt=""
                  />
                  <StatusPill status={g.status} />
                  <h1 className="text-4xl md:text-6xl font-bold tracking-tight mt-4">{g.name}</h1>
                  <p className="text-zinc-300 text-sm my-4">
                    {g.category} · {date(g)}{' '}
                    {info?.playing != null && ' · ' + compact(info.playing) + ' playing'}{' '}
                    {info?.visits != null && ' · ' + compact(info.visits) + ' visits'}
                  </p>
                  <p className="mb-6 whitespace-pre-line break-words">{g.description}</p>
                  <Link className="btn-white px-5 h-11" href={'/games?game=' + encodeURIComponent(g.id)}>
                    View options <ArrowUpRight size={16} />
                  </Link>
                </div>
              </article>
            ) : (
              content?.notes && (
                <article className="mono-card p-6 mb-8 whitespace-pre-wrap break-words">
                  {content.notes}
                </article>
              )
            )}
            <h2 className="text-2xl font-semibold tracking-tight mb-5 mt-8">
              {id ? 'More games' : 'Recently updated'}
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {list.map((game) => (
                <Tile key={game.id} game={game} />
              ))}
            </div>
            <Community />
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}
