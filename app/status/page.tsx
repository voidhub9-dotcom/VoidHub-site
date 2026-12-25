'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import Link from 'next/link'
import Navbar from '@/components/Navbar'
import { Activity, CircleCheck, CircleAlert, Gamepad2, Cpu, ChevronRight, X } from 'lucide-react'
import './status.css'
import Footer from '@/components/Footer'
import { ToastProvider } from '@/components/Toast'
import ExecutorIcon from '@/components/ExecutorIcon'
import { useRobloxInfo, placeIdOf } from '@/lib/roblox-info'
import { RefreshIcon, SearchIcon, GlobeIcon, DiscordIcon, ExternalIcon } from '@/components/Icons'

interface GameStatus {
  id: string
  name: string
  status: string
  category?: string
  updatedAt?: string
  thumbnail?: string
  placeId?: string
  robloxUrl?: string
}

interface Executor {
  name: string
  status: 'supported' | 'unsupported'
  websiteUrl?: string
  discordUrl?: string
  icon?: string
}

/** Live per-executor status from WEAO (whatexpsare.online). */
interface WeaoStatus {
  version: string
  updatedDate: string
  updateStatus: boolean
  detected: boolean
  free: boolean
  platform: string
  uncPercentage: number | null
  suncPercentage: number | null
  keysystem: boolean
}

interface WeaoData {
  robloxVersion: string
  robloxVersionDate: string
  updatedAt: string
  executors: Record<string, WeaoStatus>
}

function timeAgo(iso?: string) {
  if (!iso) return '—'
  const diff = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(diff) || diff < 0) return 'recently'
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  return `${Math.floor(days / 30)}mo ago`
}

async function request(path: string, signal: AbortSignal) {
  const res = await fetch('/api/public/' + path, { signal, cache: 'no-store' })
  if (!res.ok) throw new Error('Status unavailable')
  const data = await res.json()
  if (path !== 'weao' && !Array.isArray(data)) throw new Error('Invalid list')
  return data
}

export default function StatusPage() {
  const [games, setGames] = useState<GameStatus[]>([])
  const [executors, setExecutors] = useState<Executor[]>([])
  const [weao, setWeao] = useState<WeaoData | null>(null)
  const [tab, setTab] = useState<'scripts' | 'executors'>('scripts')
  const [filter, setFilter] = useState(0)
  const [query, setQuery] = useState('')
  const [checked, setChecked] = useState<Date | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string[]>([])
  const [countdown, setCountdown] = useState(60)
  const pending = useRef<AbortController | null>(null)
  const refresh = useCallback(async () => {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    const timeout = setTimeout(() => controller.abort(), 12000)
    setBusy(true)
    const [library, tools, feed] = await Promise.allSettled(
      ['games','executors','weao'].map(path => request(path, controller.signal))
    )
    clearTimeout(timeout)
    if (pending.current !== controller) return
    pending.current = null
    const errors = []
    if (library.status === 'fulfilled') setGames(library.value)
    else errors.push('scripts')
    if (tools.status === 'fulfilled') setExecutors(tools.value)
    else errors.push('executors')
    setWeao(feed.status === 'fulfilled' && feed.value?.executors ? feed.value : null)
    setFailed(errors)
    setChecked(new Date())
    setCountdown(60)
    setBusy(false)
  }, [])

  useEffect(() => {
    refresh()
    return () => { pending.current?.abort(); pending.current = null }
  }, [refresh])
  useEffect(() => {
    if (!checked || busy) return
    function tick() {
      const left = Math.max(0, 60 - Math.floor((Date.now() - checked!.getTime()) / 1000))
      setCountdown(left)
      if (!left && !document.hidden) refresh()
    }
    const timer = setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick) }
  }, [busy, checked, refresh])
  /** Match one of our executors to its live WEAO record by name. */
  const weaoFor = useCallback((name: string): WeaoStatus | null => {
    if (!weao) return null
    const key = name.trim().toLowerCase()
    if (weao.executors[key]) return weao.executors[key]
    const flat = key.replace(/[^a-z0-9]/g, '')
    const hit = Object.keys(weao.executors).find(k => k.replace(/[^a-z0-9]/g, '') === flat)
    return hit ? weao.executors[hit] : null
  }, [weao])

  const scripts = tab === 'scripts'
  const working = games.filter(g => g.status === 'active').length
  const supported = executors.filter(e => e.status === 'supported').length
  const down = executors.filter(e => e.status === 'supported' && weaoFor(e.name)?.updateStatus === false).length
  const totals = scripts ? [games.length, working, games.length-working] : [executors.length, supported, executors.length-supported]
  const labels = scripts ? ['All', 'Working', 'Updating'] : ['All', 'Supported', 'Unsupported']
  const stale = failed.includes(tab)
  const problems = scripts ? totals[2] : down
  const neutral = !checked || stale || !totals[0]
  const headline = !checked ? 'Checking status…' : stale ? 'Refresh failed' : !totals[0] ? 'No entries yet'
    : scripts ? problems ? problems + (problems === 1 ? ' script updating' : ' scripts updating') : 'All scripts working'
    : down ? down + (down === 1 ? ' executor down' : ' executors down') : supported + ' of ' + executors.length + ' supported'
  const Icon = neutral ? Activity : problems ? CircleAlert : CircleCheck
  const q = query.trim().toLowerCase()
  const matches = (ok: boolean) => filter === 0 || (filter === 1) === ok
  const rows = games.filter(g => matches(g.status === 'active') && [g.name,g.category].join(' ').toLowerCase().includes(q))
    .sort((a,b) => Number(a.status === 'active') - Number(b.status === 'active') || a.name.localeCompare(b.name))
  const tools = executors.filter(e => matches(e.status === 'supported') && e.name.toLowerCase().includes(q))
    .sort((a,b) => Number(a.status !== 'supported') - Number(b.status !== 'supported'))
  const groups = [
    {id:'scripts', title:'Scripts', count:working, total:games.length, label:'working', icon:Gamepad2},
    {id:'executors', title:'Executors', count:supported, total:executors.length, label:'supported', icon:Cpu},
  ] as const

  return <ToastProvider>
    <Navbar />
    <main className="monitor site-width" data-tone={neutral ? 'neutral' : problems ? 'warning' : 'good'}>
      <div className="monitor-top">
        <h1>System status</h1>
        <button onClick={refresh} disabled={busy} aria-label="Refresh now"><RefreshIcon size={15} className={busy ? 'animate-spin' : ''}/>{busy ? 'Checking' : 'Refresh'}</button>
      </div>
      <section className="signal-panel" aria-label="Overview">
        <svg viewBox="0 0 560 160" aria-hidden="true" preserveAspectRatio="none">
          <path d="M0 86H166L185 73L204 99L239 34L274 133L310 12L347 121L374 59L394 89L416 78L433 86H560"/>
        </svg>
        <div className="signal-title"><Icon /><h2 aria-live="polite">{headline}</h2></div>
        <p>{checked && !stale && <>Checked {checked.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})} · </>}{stale && (totals[0] ? 'Showing earlier data · ' : 'Data unavailable · ')}{busy ? 'Checking now…' : 'Next check in ' + countdown + 's'}</p>
      </section>
      <div className="monitor-tabs" role="group" aria-label="Status category">
        {groups.map(group => <button key={group.id} aria-pressed={tab === group.id}
          onClick={() => { setTab(group.id); setFilter(0); setQuery('') }}>
          <span><group.icon size={18}/>{group.title}</span>
          <small>{failed.includes(group.id) ? 'Refresh failed' : !checked ? 'Checking…' : <><strong>{group.count}</strong> / {group.total} {group.label}</>}</small>
          <i aria-hidden="true"><b style={{width:(group.total ? 100 * group.count/group.total : 0)+'%'}} /></i>
        </button>)}
      </div>
      <div className="monitor-toolbar">
        <label><SearchIcon size={17}/><input type="search" aria-label={'Search '+tab} placeholder={scripts ? 'Search games or categories' : 'Search executors'} value={query} onChange={e=>setQuery(e.target.value)}/>
          {query && <button aria-label="Clear search" onClick={()=>setQuery('')}><X size={17}/></button>}</label>
        <div role="group" aria-label="Filter by status">{labels.map((name,i) =>
          <button key={name} aria-pressed={filter===i} onClick={()=>setFilter(i)}>{name} <span>{totals[i]}</span></button>)}</div>
      </div>
      {!scripts && <p className="monitor-note">{weao?.robloxVersion ? 'Roblox ' + weao.robloxVersion.replace(/^version-/,'') : 'Showing VoidHub compatibility. Live version data unavailable.'}</p>}
      <div className="monitor-grid" key={tab}>
        {!checked ? Array.from({length:6},(_,i)=><div key={i} className="animate-pulse h-24" />)
          : scripts ? rows.map(g=><ScriptRow key={g.id} game={g}/>)
          : tools.map(e=>e.status==='supported' ? <ExecutorRow key={e.name} exec={e} live={weaoFor(e.name)}/> :
            <div key={e.name} className="off-row"><ExecutorIcon name={e.name} icon={e.icon} size={40}/>{e.name}<small>Unsupported</small></div>)}
      </div>
      {checked && !(scripts ? rows : tools).length && <div className="monitor-empty">
        {stale && !totals[0] ? 'Unable to load this list.' : !totals[0] ? 'No entries listed.' : !q && scripts && filter===2 ? 'No scripts are updating.' : 'No matches found.'}
        {!!totals[0] && <button onClick={()=>{setQuery('');setFilter(0)}}>Show all {tab}</button>}
      </div>}
      {!scripts && <a className="monitor-note" href="https://weao.gg/" target="_blank" rel="noopener noreferrer">Version data from WEAO <ExternalIcon size={13}/></a>}
    </main>
    <Footer />
  </ToastProvider>
}

function ScriptRow({game}: {game: GameStatus}) {
  const info = useRobloxInfo(placeIdOf(game))
  const [failed,setFailed] = useState<string[]>([])
  const icon = [info?.thumbnail,game.thumbnail].find(src=>src && !failed.includes(src))
  const active = game.status==='active'
  return <Link href={'/games?game='+encodeURIComponent(game.id)} className="monitor-game">
    {icon ? <img src={icon} alt="" onError={()=>setFailed(ids=>[...ids,icon])}/> : <span>{game.name.slice(0,1)}</span>}
    <div><h3>{game.name}</h3>
      <p>{game.category}{game.category && game.updatedAt && ' · '}{game.updatedAt && 'Updated '+timeAgo(game.updatedAt)}</p>
    </div>
    <small data-active={active}>{active ? 'Working' : 'Updating'}</small><ChevronRight size={16}/>
  </Link>
}
function ExecutorRow({ exec, live }: { exec: Executor; live: WeaoStatus | null }) {
  const down = live?.updateStatus === false
  const tags = [
    live?.platform,
    live ? (live.free ? 'Free' : 'Paid') : null,
    live?.uncPercentage != null ? `${live.uncPercentage}% UNC` : null,
  ].filter(Boolean) as string[]
  return (
    <div className="px-4 py-3.5">
      <div className="flex items-center gap-3">
        <ExecutorIcon name={exec.name} icon={exec.icon} size={40} className="!rounded-xl" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[0.95rem] text-white truncate">{exec.name}</span>
            {live?.version && <span className="font-gmono text-[0.62rem] text-[#555] truncate">v{live.version}</span>}
          </div>
          {tags.length > 0 ? (
            <div className="mt-1 flex flex-wrap gap-1">
              {tags.map(t => <span key={t} className="h-5 px-1.5 rounded-md border border-[#222] font-gmono text-[0.6rem] text-[#8a8a8a] flex items-center">{t}</span>)}
            </div>
          ) : (
            <span className="block text-xs text-[#6b6b6b]">Live status unavailable</span>
          )}
        </div>
        <span className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-xs shrink-0 border ${
          down ? 'border-danger/30 text-danger bg-danger/[0.06]' : 'border-success/25 text-success bg-success/[0.06]'
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full ${down ? 'bg-danger' : 'bg-success'}`} />
          {down ? 'Down' : live ? 'Ready' : 'Supported'}
        </span>
      </div>
      <div className="mt-2.5 ml-[52px] flex gap-4 items-center">
        <a href="https://weao.gg/" target="_blank" rel="noopener noreferrer"
          className="flex items-center gap-1.5 text-xs font-medium text-white bg-white/[0.06] border border-white/[0.1] hover:bg-white/[0.12] transition-colors px-2.5 py-1 rounded-full">
          <ExternalIcon size={11} /> Get
        </a>
        {exec.websiteUrl && (
          <a href={exec.websiteUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-xs text-[#6b6b6b] hover:text-white"><GlobeIcon size={12} /> Website</a>
        )}
        {exec.discordUrl && (
          <a href={exec.discordUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-xs text-[#6b6b6b] hover:text-white"><DiscordIcon size={12} /> Discord</a>
        )}
      </div>
    </div>
  )
}
