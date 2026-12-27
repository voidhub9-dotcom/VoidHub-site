'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Activity, ArrowRight, ArrowUpRight, ChevronDown, CircleHelp, KeyRound, Terminal } from 'lucide-react'
import { LatestChanges } from '@/components/UpdateStream'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { BrandMark, GameWall, LightTrail } from '@/components/BrandArt'
import LoadstringBox from '@/components/LoadstringBox'
import GamesMarquee, { type MarqueeGame } from '@/components/GamesMarquee'
import { ToastProvider } from '@/components/Toast'
import { DiscordIcon } from '@/components/Icons'
import { initializeStorage } from '@/lib/storage'
import { fetchPublicSettings } from '@/lib/public-settings'

const questions = [
  ['Is VoidHub free?', 'You can get a free key from the Get key page. The store lists optional paid plans.'],
  ['Do I need a key for each game?', 'One VoidHub key covers the supported games. If your key expires, open Get key to see the available options.'],
  ['Can I use VoidHub on mobile?', 'Check Status to see which desktop and mobile executors are currently supported.'],
  ['How do updates work?', 'The same loader picks up new builds. Check Status to see which games are being updated.'],
  ['Is there a risk to my account?', 'Using third-party scripts can lead to account restrictions. Always check the rules of the game and platform.'],
  ['How do I request a game?', 'Share the game name and Roblox link in the Discord suggestions channel.'],
]

export default function HomePage() {
  const [discord, setDiscord] = useState('https://discord.gg/YcWcy6AgcN')
  const [brand, setBrand] = useState({ name: 'VoidHub', logo: '' })
  const [games, setGames] = useState<MarqueeGame[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [supported, setSupported] = useState<number | null>(null)

  useEffect(() => {
    initializeStorage()
    const controller = new AbortController()
    const { signal } = controller
    fetchPublicSettings().then(r => r.json()).then(d => {
      if (d.discord) setDiscord(d.discord)
      setBrand({ name: d.links?.siteName || 'VoidHub', logo: d.links?.logoUrl?.trim() || '' })
    }).catch(() => {})

    fetch('/api/public/games', { signal })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(list => Array.isArray(list) ? setGames(list) : setError(true))
      .catch(() => { if (!signal.aborted) setError(true) })
      .finally(() => { if (!signal.aborted) setLoading(false) })
    fetch('/api/public/executors', { signal })
      .then(r => r.json())
      .then(d => {
        if (Array.isArray(d)) setSupported(d.filter(e => e.status === 'supported').length)
      }).catch(() => {})
    return () => controller.abort()
  }, [])

  return (
    <ToastProvider>
      <Navbar />
      <main className="home">
        <section className="home-hero" aria-labelledby="brand-title">
          <LightTrail />
          <GameWall priority />
          <div className="site-width hero-content">
            <div className="hero-brand">
              <BrandMark src={brand.logo} />
              <h1 id="brand-title">{brand.name}</h1>
              <p><span className="text-chrome">10+</span> Games<span className="hero-period">.</span> <span>One script.</span></p>
              <div className="hero-actions">
                <LoadstringBox compact />
                <Link href="/games" className="btn-outline">Browse games <ArrowRight size={17} /></Link>
              </div>
            </div>
          </div>
        </section>

        <GamesMarquee games={games} loading={loading} error={error} discordLink={discord} />

        <LatestChanges games={games} />

        <section id="get" className="site-width home-setup" aria-labelledby="setup-title">
          <div>
            <span className="kicker"><Terminal />Setup</span>
            <h2 id="setup-title">One loader for every game</h2>
            <p>VoidHub detects your game and loads its latest script. You can keep the same line after each update.</p>
            <div className="setup-links">
              <Link href="/getkey"><KeyRound /> Get a key <ArrowUpRight /></Link>
              <Link href="/status"><Activity /> {supported ?? 'Check'} {supported !== null ? 'supported executors' : 'status'} <ArrowUpRight /></Link>
            </div>
          </div>
          <LoadstringBox />
        </section>

        <section className="site-width home-help" aria-labelledby="questions-title">
          <div>
            <span className="kicker"><CircleHelp />Support</span>
            <h2 id="questions-title">Common questions</h2>
            <Link href="/faq" className="text-link">Visit help centre <ArrowRight size={16} /></Link>
            <div className="mt-4"><Link href="/updates" className="text-link">Latest updates <ArrowRight size={16}/></Link></div>
          </div>
          <div>
            {questions.map(([question, answer]) => (
              <details key={question} name="help">
                <summary>{question}<ChevronDown size={18}/></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="site-width">
          <div className="community-callout">
            <LightTrail />
            <div>
              <h2>Join the community</h2>
              <p>Request a game, follow updates or get help on Discord.</p>
            </div>
            <a href={discord} target="_blank" rel="noopener noreferrer" className="btn-white">
              <DiscordIcon size={19} /> Join Discord
            </a>
          </div>
        </section>
      </main>
      <Footer />
    </ToastProvider>
  )
}
