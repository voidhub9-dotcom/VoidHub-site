'use client'

import { Heart } from 'lucide-react'
import { useState } from 'react'
import { ExternalIcon, CheckIcon, CopyIcon, GamesIcon, UsersIcon } from '@/components/Icons'
import { useRobloxInfo, placeIdOf, compact, isNewGame } from '@/lib/roblox-info'

export interface PublicGame {
  id: string
  name: string
  description: string
  category: string
  status: 'active' | 'outdated'
  thumbnail: string
  scriptLink?: string
  robloxUrl?: string
  placeId?: string
  createdAt: string
  updatedAt: string
}

/** Every game runs off the same protected loader, so all cards copy this. */
export function loaderScript() {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.voidon.top'
  return `loadstring(game:HttpGet("${origin}/api/loader"))()`
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const el = document.createElement('textarea')
    el.value = text
    document.body.appendChild(el)
    el.select()
    document.execCommand('copy')
    document.body.removeChild(el)
  }
}

export function StatusPill({ status, className = '' }: { status: PublicGame['status']; className?: string }) {
  const ok = status !== 'outdated'
  return (
    <span className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 font-gmono text-[0.62rem] text-white ${className}`}>
      <span className="relative flex w-1.5 h-1.5">
        <span className={`relative w-1.5 h-1.5 rounded-full ${ok ? 'bg-success' : 'bg-danger'}`} />
      </span>
      {ok ? "Working" : "Updating"}
    </span>
  )
}

interface GameCardProps {
  game: PublicGame
  onOpen?: (game: PublicGame) => void
  /** Static render for previews (admin wizard): no clicks, no network. */
  saved?: boolean
  onSave?: () => void
  preview?: boolean
}

export default function GameCard({ game, onOpen, saved, onSave, preview = false }: GameCardProps) {
  const info = useRobloxInfo(preview ? undefined : placeIdOf(game))
  const [copied, setCopied] = useState(false)
  const [failedIcons, setFailedIcons] = useState<string[]>([])

  const icon = [info?.thumbnail, game.thumbnail].find(url => url && !failedIcons.includes(url))
  const fresh = isNewGame(game.createdAt)

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (preview) return
    await copyText(loaderScript())
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <article className="library-card" data-preview={preview || undefined}>
      <div className="cover-art">
        {icon
          ? <img src={icon} alt="" loading="lazy" decoding="async" onError={() => setFailedIcons(urls => [...urls, icon])} />
          : <GamesIcon size={38} className="text-silver-mid" />}
        <StatusPill status={game.status} />
        {fresh && <span className="new-label">New</span>}
      </div>
      {onSave && <button type="button" className="save-game" aria-label={'Save ' + game.name}
        aria-pressed={saved} onClick={onSave} title={saved ? 'Remove from saved' : 'Save on this device'}>
        <Heart size={17} fill={saved ? 'currentColor' : 'none'} />
      </button>}
      <div className="cover-info">
        <h3>
          <button type="button" disabled={preview} onClick={() => onOpen?.(game)}
            aria-label={`View ${game.name} details`} title={game.name}>
            {game.name || 'Untitled game'}
          </button>
        </h3>
        <div className="cover-meta">
          <span>{game.category || 'Roblox'}</span>
          {info?.playing != null && <span><UsersIcon size={13} /> {compact(info.playing)} playing</span>}
        </div>
        <div className="cover-actions">
          <button type="button" onClick={handleCopy} disabled={preview} aria-label={`Copy script for ${game.name}`}>
            {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />} {copied ? 'Copied' : 'Copy script'}
          </button>
          {game.robloxUrl && <a href={preview ? undefined : game.robloxUrl} target="_blank"
            rel="noopener noreferrer" aria-label={`Open ${game.name} in Roblox`} title="Open in Roblox">
            <ExternalIcon size={15} />
          </a>}
        </div>
      </div>
    </article>
  )
}
