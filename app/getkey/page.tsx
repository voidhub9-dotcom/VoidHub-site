'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Link2, Box, ArrowUpRight, ChevronDown, ShieldCheck, KeyRound } from 'lucide-react'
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

const fetcher = async (url: string) => {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Key options unavailable')
  return response.json()
}

function Steps({ joined }: { joined: boolean }) {
  return <ol className="key-steps" aria-label="Get key progress">
    <li aria-current={!joined ? 'step' : undefined}><span>{joined ? <CheckIcon size={15} /> : '1'}</span>Discord</li>
    <li aria-current={joined ? 'step' : undefined}><span>2</span>Get key</li>
  </ol>
}

function KeyHelp({ discord }: { discord?: string }) {
  return <section className="key-help">
    <h2>Key help</h2>
    {[
      ['Where do I find my key?', 'Choose a provider and finish its steps in the new tab. Copy the key shown there and keep it private.'],
      ['The provider didn’t open', 'Check whether your browser blocked the new tab. Return here and tap the provider again, or try opening this page in Safari or Chrome.'],
      ['My key expired', 'Return to the provider for a fresh key. If the new one fails, check the status page before contacting support.'],
    ].map(([title, answer]) => <details key={title}>
      <summary>{title}<ChevronDown size={16} /></summary><p>{answer}</p>
    </details>)}
    <div><Link href="/status">Check status <ArrowUpRight size={15}/></Link>
      {discord && <a href={discord} target="_blank" rel="noopener noreferrer">Discord support <ArrowUpRight size={15}/></a>}</div>
  </section>
}

/** Remember that the visitor passed the Discord gate so they skip it next time. */
const GATE_KEY = 'voidhub_key_gate_passed'

function GetKeyContent() {
  const { data, isLoading, error, mutate } = useSWR<KeyPageData>('/api/public/keypage', fetcher)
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

  if (error && !data) return <div className="key-flow text-center">
    <h1 className="text-2xl font-semibold">Couldn’t load key options</h1>
    <button className="btn-white mt-5 px-6 h-12" onClick={() => mutate()}>Try again</button>
  </div>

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

  const discord = data.discordUrlOverride || data.discord
  if (data.providers.length === 1 && data.providers[0].url === rewardUrl) {
    const locked = data.requireDiscord && !gatePassed
    return <div className="key-flow">
      <section className="overflow-hidden rounded-3xl border border-white/15 bg-[#09090b] shadow-2xl">
        <header className="relative isolate overflow-hidden p-6 sm:p-9" style={{background:'radial-gradient(ellipse at 88% 5%,#48494e,transparent 55%),linear-gradient(125deg,#19191c,#080808)'}}>
          <KeyRound aria-hidden="true" size={176} strokeWidth={1.1} className="absolute -top-6 -right-6 -z-10 text-white/10 -rotate-12"/>
          <div className="flex items-center gap-2 font-mono uppercase tracking-widest text-xs text-zinc-300"><KeyRound size={15}/> VoidHub · 24h access</div>
          <h1 className="mt-5 text-chrome text-4xl sm:text-5xl font-semibold tracking-tight">{data.title}</h1>
          <p className="text-sm text-zinc-300 mt-3">Complete one sponsored option for a day of access.</p>
        </header>
        <div className="px-5 sm:px-9">
          {data.requireDiscord && <section className="py-5 border-b border-white/10">
            <div className="flex gap-3 items-center"><DiscordIcon size={22}/><h2 className="font-semibold">Join Discord</h2>
              {!locked && <a href={discord} className="ml-auto text-sm underline" target="_blank" rel="noopener noreferrer">Open Discord</a>}
            </div>
            {locked && <>
              <p className="mt-2 text-sm text-zinc-400">{data.discordGateText}</p>
              <div className="flex flex-col sm:flex-row gap-2 mt-4">
                <a href={discord} target="_blank" rel="noopener noreferrer" onClick={passGate} className="btn-white h-12 px-5 justify-center">Join Discord <ArrowUpRight size={16}/></a>
                <button className="btn-outline h-12 px-5 justify-center" onClick={passGate}>I’ve already joined</button>
              </div></>}
          </section>}
          <section className="py-6">
            <h2 className="font-semibold text-lg tracking-tight">Reward options</h2>
            <div className="grid grid-cols-2 gap-3 mt-4">
              {[{name:'Linkvertise',Icon:Link2,color:'#ffad55'},{name:'LootLabs',Icon:Box,color:'#65dbff'}].map(({name,Icon,color})=>
                <div key={name} className="rounded-2xl border border-white/10 p-4 sm:p-5" style={{background:'linear-gradient(145deg,'+color+'1a,transparent 85%)'}}>
                  <Icon style={{color}} size={26}/><div className="mt-4 font-semibold text-sm sm:text-lg">{name}</div>
                </div>)}
            </div>
            <p className="mt-4 text-sm leading-relaxed text-zinc-300">Choose one available provider on FlowAuth. Finish its steps in the same browser, then copy your key.</p>
            {data.instructions && <p className="text-sm my-3">{data.instructions}</p>}
            <a href={locked?undefined:rewardUrl} aria-disabled={locked} className="btn-white w-full justify-center mt-5 h-12 aria-disabled:opacity-40" target="_blank" rel="noopener noreferrer">Continue to FlowAuth <ArrowUpRight size={17}/></a>
            <p className="text-xs mt-3 text-center text-zinc-400" role="status">{locked?'Complete the Discord step to continue.':'Opens in a new tab · Sponsored offers may open pop-ups.'}</p>
          </section>
        </div>
      </section>
      <div className="key-safety"><ShieldCheck size={18}/>{data.footerNote || 'Keep your key private.'}</div>
      <KeyHelp discord={discord}/>
    </div>
  }
  if (data.requireDiscord && !gatePassed) {
    return <div className="key-flow">
      <Steps joined={false} />
      <section className="key-intro mono-card">
        <div className="key-emblem"><DiscordIcon size={32} /></div>
        <h1>Join the Discord</h1>
        <p>{data.discordGateText}</p>
        <a href={discord} target="_blank" rel="noopener noreferrer" onClick={passGate} className="btn-white">
          Join Discord <ArrowUpRight size={18} />
        </a>
        <button onClick={passGate} className="btn-outline">I’ve already joined <ChevronRightIcon size={16} /></button>
      </section>
      <KeyHelp discord={discord} />
    </div>
  }

  // Provider options
  return (
    <div className="key-flow">
      {data.requireDiscord && <Steps joined />}
      {data.bannerImageUrl && (
        <div className="rounded-2xl overflow-hidden border border-[#1c1c1c] mb-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={data.bannerImageUrl} alt="" className="w-full max-h-44 object-cover" />
        </div>
      )}

      <div className="flex flex-col items-start">
        <span className="kicker"><KeyRound /> Key access</span>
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

      <div className="key-safety"><ShieldCheck size={19} /><span>{data.footerNote || 'Keep your key private. Never post it in a support chat.'}</span></div>
      <KeyHelp discord={discord} />
    </div>
  )
}

const rewardUrl = 'https://flowauth.net/reward/647035931b7937d31d2c841c29b48894'

function ProviderRow({ provider: p, index: i }: { provider: KeyProvider; index: number }) {
  const [iconErr, setIconErr] = useState(false)
  if (p.url === rewardUrl) p = { ...p, name: 'Linkvertise or LootLabs', description: 'Choose one available method on FlowAuth.', buttonText: 'Open FlowAuth' }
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

      <span className="provider-cta w-full sm:w-auto justify-center shrink-0 inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#2a2a2a] text-[#d4d4d4] text-xs transition-colors group-hover:bg-white group-hover:text-black group-hover:border-white">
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
