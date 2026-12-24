'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Gamepad2 } from 'lucide-react'
import GameCard, { type PublicGame } from '@/components/GameCard'
import GameCardSkeleton from '@/components/GameCardSkeleton'
import GameSheet from '@/components/GameSheet'

export type MarqueeGame = PublicGame

export default function GamesMarquee({
  games, loading, error, discordLink,
}: { games: MarqueeGame[]; loading: boolean; error: boolean; discordLink: string }) {
  const [open, setOpen] = useState<PublicGame | null>(null)
  return (
    <section className="home-library site-width" aria-labelledby="library-title">
      <div className="library-heading">
        <h2 id="library-title">Supported games</h2>
        <Link href="/games" className="text-link">View all {games.length || ''} <ArrowRight size={16} /></Link>
      </div>
      {loading || games.length > 0 ? (
        <div className="library-grid" aria-busy={loading}>
          {loading ? Array.from({ length: 4 }, (_, i) => <GameCardSkeleton key={i} />)
            : games.slice(0, 4).map(g => <GameCard key={g.id} game={g} onOpen={setOpen} />)}
        </div>
      ) : (
        <div className="library-empty mono-card" role="status">
          <Gamepad2 size={30} />
          <span>{error ? 'The game library is unavailable.' : 'No games are listed yet.'}</span>
          {error ? <Link href="/games" className="btn-outline">Try again</Link> :
            <a href={discordLink} className="btn-outline" target="_blank" rel="noopener noreferrer">Request a game</a>}
        </div>
      )}
      <GameSheet game={open} onClose={() => setOpen(null)} />
    </section>
  )
}
