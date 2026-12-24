'use client'

import { useState, useEffect } from 'react'
import useSWR from 'swr'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { ToastProvider } from '@/components/Toast'
import { DiscordIcon, KeyIcon, CheckIcon, ChevronRightIcon } from '@/components/Icons'

interface KeyProvider {
  id: string
  name: string
  url: string
  description: string
  badge: string
  iconUrl: string
  keyDuration: string
  checkpoints: string
  buttonText: string
  enabled: boolean
}

interface KeyPageData {
  enabled: boolean
  title: string
  subtitle: string
  requireDiscord: boolean
  discordGateText: string
  instructions: string
  bannerImageUrl: string
  footerNote: string
  discordUrlOverride: string
  providers: KeyProvider[]
  discord: string
}

const fetcher = (url: string) => fetch(url).then(r => r.json())

/** Remember that the visitor passed the Discord gate so they skip it next time. */
const GATE_KEY = 'voidhub_key_gate_passed'

function GetKeyContent() {
  const { data, isLoading } = useSWR<KeyPageData>('/api/public/keypage', fetcher)
  const [gatePassed, setGatePassed] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    if (typeof window !== 'undefined' && sessionStorage.getItem(GATE_KEY) === 'true') {
      setGatePassed(true)
    }
  }, [])

  const passGate = () => {
    sessionStorage.setItem(GATE_KEY, 'true')
    setGatePassed(true)
  }

  if (isLoading || !mounted) {
    return (
      <div className="flex items-center justify-center py-40">
        <div className="w-8 h-8 border-2 border-white/15 border-t-white rounded-full animate-spin" />
        <span className="sr-only">Loading</span>
      </div>
    )
  }

  // Page disabled by admin
  if (!data || !data.enabled) {
    return (
      <div className="max-w-md mx-auto px-4 pt-32 md:pt-40 pb-24">
        <div className="mono-card flex flex-col items-center text-center p-8">
          <span className="w-12 h-12 rounded-2xl border border-[#262626] bg-white/[0.03] flex items-center justify-center">
            <KeyIcon size={22} className="text-[#8a8a8a]" />
          </span>
          <h1 className="mt-5 text-xl font-semibold tracking-tight text-white">Key system offline</h1>
          <p className="mt-2 text-sm text-[#999] leading-relaxed">
            Keys aren&apos;t being handed out right now. Check back later, or join the Discord for
            updates.
          </p>
          {data?.discord && (
            <a
              href={data.discord}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-white h-11 px-5 mt-6 text-sm"
            >
              <DiscordIcon size={16} />
              <span>Join the Discord</span>
            </a>
          )}
        </div>
      </div>
    )
  }

  // Discord gate step
  if (data.requireDiscord && !gatePassed) {
    return (
      <div className="max-w-md mx-auto px-4 pt-32 md:pt-40 pb-24">
        <div className="mono-card flex flex-col items-center text-center p-8">
          <span className="w-12 h-12 rounded-2xl bg-white text-black flex items-center justify-center">
            <DiscordIcon size={22} />
          </span>
          <p className="mt-5 font-gmono text-[0.62rem] uppercase tracking-[0.18em] text-[#8a8a8a]">
            step 1 of 2
          </p>
          <h1 className="mt-2 text-xl font-semibold tracking-tight text-white">Join the Discord first</h1>
          <p className="mt-2 text-sm text-[#999] leading-relaxed">{data.discordGateText}</p>
          <a
            href={data.discordUrlOverride || data.discord}
            target="_blank"
            rel="noopener noreferrer"
            onClick={passGate}
            className="btn-white w-full h-11 mt-6 text-sm"
          >
            <DiscordIcon size={16} />
            <span>Join Discord server</span>
          </a>
          <button
            onClick={passGate}
            className="mt-4 min-h-10 px-3 text-xs text-[#8a8a8a] hover:text-white transition-colors"
          >
            I&apos;ve already joined — continue
          </button>
        </div>
      </div>
    )
  }

  // Provider options
  return (
    <div className="max-w-3xl mx-auto px-4 pt-28 md:pt-36 pb-24">
      {data.bannerImageUrl && (
        <div className="rounded-2xl overflow-hidden border border-[#1c1c1c] mb-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={data.bannerImageUrl} alt="" className="w-full max-h-44 object-cover" />
        </div>
      )}

      <div className="flex flex-col items-start">
        <span className="inline-flex items-center gap-2 h-7 px-3 rounded-full border border-[#262626] bg-white/[0.03] font-gmono text-[0.68rem] text-[#a3a3a3]">
          <span className="w-1.5 h-1.5 rounded-full bg-white" />
          key system · free
        </span>
        <h1 className="mt-5 font-semibold tracking-[-0.04em] leading-[1] text-[clamp(2.1rem,5vw,3.4rem)] text-chrome">
          {data.title}
        </h1>
        {data.subtitle && (
          <p className="mt-4 text-[#999] text-base leading-relaxed max-w-lg">{data.subtitle}</p>
        )}
        {data.instructions && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#1f1f1f] bg-[#0a0a0a] px-4 py-3 max-w-lg">
            <CheckIcon size={14} className="text-[#c9c9c9] shrink-0 mt-0.5" />
            <p className="text-xs text-[#999] leading-relaxed">{data.instructions}</p>
          </div>
        )}
      </div>

      {data.providers.length === 0 ? (
        <div className="mono-card mt-8 flex flex-col items-center text-center px-6 py-14">
          <span className="w-12 h-12 rounded-2xl border border-[#262626] bg-white/[0.03] flex items-center justify-center">
            <KeyIcon size={22} className="text-[#8a8a8a]" />
          </span>
          <p className="mt-5 text-lg font-medium text-white">No key options live yet</p>
          <p className="mt-1.5 text-sm text-[#999]">
            Nothing to complete right now — check back soon or ask in the Discord.
          </p>
        </div>
      ) : (
        <div className="key-providers mt-8 rounded-2xl border border-[#1c1c1c] bg-[#070707] overflow-hidden">
          {data.providers.map((p, i) => (
            <ProviderRow key={p.id} provider={p} index={i} />
          ))}
        </div>
      )}

      {data.footerNote && (
        <p className="mt-8 text-center text-xs text-[#8a8a8a] text-pretty">{data.footerNote}</p>
      )}
    </div>
  )
}

function ProviderRow({ provider: p, index: i }: { provider: KeyProvider; index: number }) {
  const [iconErr, setIconErr] = useState(false)
  return (
    <a
      href={p.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`group flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-4 px-4 md:px-5 py-4 hover:bg-white/[0.03] transition-colors ${
        i > 0 ? 'border-t border-[#171717]' : ''
      }`}
    >
      <span className="hidden sm:flex w-6 shrink-0 font-gmono text-[0.62rem] text-[#777] tabular-nums">
        {String(i + 1).padStart(2, '0')}
      </span>

      {p.iconUrl && !iconErr ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={p.iconUrl}
          alt=""
          onError={() => setIconErr(true)}
          className="w-10 h-10 rounded-xl object-cover shrink-0 border border-[#262626]"
        />
      ) : (
        <span className="w-10 h-10 rounded-xl border border-[#262626] bg-[#0f0f0f] text-white text-sm font-medium flex items-center justify-center shrink-0">
          {p.name.charAt(0).toUpperCase()}
        </span>
      )}

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm md:text-[0.95rem] font-medium text-white truncate">{p.name}</span>
          {p.badge && (
            <span className="inline-flex items-center h-5 px-1.5 rounded border border-white/15 bg-white/[0.06] font-gmono text-[0.55rem] uppercase tracking-[0.14em] text-[#d4d4d4]">
              {p.badge}
            </span>
          )}
        </div>
        {p.description && (
          <p className="mt-0.5 text-xs text-[#999] leading-relaxed text-pretty">{p.description}</p>
        )}
        {(p.keyDuration || p.checkpoints) && (
          <div className="mt-2 flex items-center gap-2 flex-wrap font-gmono text-[0.58rem] uppercase tracking-[0.12em] text-[#8a8a8a]">
            {p.keyDuration && <span>{p.keyDuration}</span>}
            {p.keyDuration && p.checkpoints && <span className="text-[#444]">·</span>}
            {p.checkpoints && <span>{p.checkpoints}</span>}
          </div>
        )}
      </div>

      <span className="w-full sm:w-auto justify-center shrink-0 inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#2a2a2a] text-[#d4d4d4] text-xs transition-colors group-hover:bg-white group-hover:text-black group-hover:border-white">
        {(p.buttonText || 'Get key')}
        <ChevronRightIcon size={13} />
      </span>
    </a>
  )
}

export default function GetKeyPage() {
  return (
    <ToastProvider>
      <div className="min-h-screen flex flex-col bg-black font-display">
        <Navbar />
        <main className="key-page flex-1 relative mono-grain">
          <div className="absolute inset-0 mono-spot pointer-events-none" />
          <div className="relative">
            <GetKeyContent />
          </div>
        </main>
        <Footer />
      </div>
    </ToastProvider>
  )
}
