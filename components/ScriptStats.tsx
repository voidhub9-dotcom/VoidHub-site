'use client'
import { useState } from 'react'
import useSWR from 'swr'
import { Activity, Code2, Copy, RefreshCw, Layers, Radio } from 'lucide-react'
import { snippet } from '@/lib/script-snippet'
import type { report } from '@/lib/script-stats'
import RuntimePanel from './RuntimePanel'
const url = '/api/admin/script-stats'
const btn = 'btn-outline h-10 px-3 text-xs'
const panel = 'bg-white/[.035] border border-white/10 rounded-2xl p-4 min-w-0'
type Tab = 'Overview' | 'Live' | 'Setup' | 'Servers'
const tabs = [
  ['Overview', Layers],
  ['Live', Radio],
  ['Setup', Code2],
  ['Servers', Activity],
] as const
export default function ScriptStats() {
  const {
    data: d,
    error,
    mutate,
  } = useSWR<ReturnType<typeof report>>(
    url,
    async (path: string) => {
      const res = await fetch(path, { cache: 'no-store' })
      if (!res.ok) throw Error()
      return res.json()
    },
    { refreshInterval: 20000 },
  )
  const [selected, set] = useState<Tab | null>(null)
  const tab = selected || (d?.id ? 'Overview' : 'Setup')
  const [range, period] = useState(7)
  const [read, expand] = useState(false)
  const [busy, lock] = useState(false)
  const [message, say] = useState('')
  const [point, choose] = useState<number | null>(null)
  async function change(action: string) {
    if (!d || busy) return
    if (
      action === 'rotate' &&
      !confirm(
        'Replace your project ID? All existing snippets will stop reporting. Historical counts will stay.',
      )
    )
      return
    if (
      action === 'pause' &&
      !confirm('Pause reporting and end live sessions? Scripts must restart after you resume.')
    )
      return
    lock(true)
    say('')
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, id: d.id }),
      })
      if (!res.ok) throw Error()
      await mutate()
      say(
        action === 'create'
          ? 'Project ready. Copy the two lines below.'
          : action === 'rotate'
            ? 'ID changed. Replace both snippets.'
            : 'Settings saved.',
      )
    } catch {
      say('Could not confirm this change. Refresh and retry.')
    } finally {
      lock(false)
    }
  }
  const days = d?.days.slice(-range) || []
  const starts = days.reduce((a, b) => a + b.starts, 0)
  const before = d?.days.slice(-range * 2, -range).reduce((a, b) => a + b.starts, 0) || 0
  const max = Math.max(1, ...days.map((b) => b.starts))
  const focus = days[point ?? days.length - 1]
  const last = d?.last ? new Date(d.last).toLocaleString() : 'No reports yet'
  return (
    <section className="request-analytics mb-6 min-w-0" aria-label="Script analytics">
      <div className="request-analytics-head">
        <div>
          <p className="request-eyebrow">
            <Activity size={14} /> VOIDHUB
          </p>
          <h3>Script analytics</h3>
        </div>
        <button className={btn} aria-label="Refresh script analytics" onClick={() => mutate()}>
          <RefreshCw size={15} />
        </button>
      </div>
      <nav aria-label="Analytics sections" className="grid grid-cols-4 bg-black/50 rounded-xl p-1 my-5 gap-1">
        {tabs.map(([name, Icon]) => (
          <button
            key={name}
            aria-pressed={tab === name}
            onClick={() => {
              set(name)
              say('')
            }}
            className={
              'flex flex-col md:flex-row justify-center items-center gap-1 py-3 rounded-lg text-xs ' +
              (tab === name ? 'bg-white text-black font-semibold' : 'text-zinc-300 hover:bg-white/10')
            }
          >
            <Icon size={15} />
            {name}
          </button>
        ))}
      </nav>
      {tab === 'Servers' ? (
        <RuntimePanel />
      ) : error ? (
        <p role="alert">Analytics unavailable. Refresh to try again.</p>
      ) : !d ? (
        <p>Loading reports…</p>
      ) : (
        <>
          {d.paused && <p className="text-amber-300 text-sm mb-3">Reporting paused. Resume in Setup.</p>}
          {tab === 'Setup' ? (
            <div className="space-y-4 text-sm">
              <div className="grid md:grid-cols-3 gap-2">
                {[
                  'Copy the two lines into each final script once.',
                  'Each run reports a start and checks in every five minutes.',
                  'Open Live to see recent check-ins by game.',
                ].map((t, i) => (
                  <div key={i} className={panel}>
                    <span className="text-zinc-400 font-mono text-xs">0{i + 1}</span>
                    <p className="mt-2">{t}</p>
                  </div>
                ))}
              </div>
              <div className={panel}>
                <div className="flex gap-3 items-center flex-wrap justify-between">
                  <strong>Top of your script</strong>
                  {d.id && (
                    <div className="flex gap-3">
                      <button className="text-zinc-300" onClick={() => expand(!read)}>
                        {read ? 'Collapse' : 'Read code'}
                      </button>
                      <button
                        className="btn-white h-10 px-4 text-xs"
                        disabled={busy || d.paused}
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(snippet(d.id))
                            say('Two lines copied.')
                          } catch {
                            say('Select the code below to copy it manually.')
                          }
                        }}
                      >
                        <Copy size={14} />
                        Copy
                      </button>
                    </div>
                  )}
                </div>
                {d.id ? (
                  <pre
                    tabIndex={0}
                    className="my-4 p-4 bg-black rounded-xl text-xs leading-6 overflow-auto max-h-72 select-all"
                  >
                    {snippet(d.id, !read)}
                  </pre>
                ) : (
                  <button
                    className="btn-white h-11 px-4 my-4"
                    disabled={busy}
                    onClick={() => change('create')}
                  >
                    Create public project ID
                  </button>
                )}
                <p role="status" className="text-emerald-300 mb-2">
                  {message}
                </p>
                <p className="text-zinc-400">
                  Use an HTTP-enabled Lua environment with Roblox services. Call{' '}
                  <code className="text-white">vhStop()</code> when your script unloads. Otherwise reporting
                  continues until its task stops.
                </p>
                <details className="mt-3">
                  <summary className="cursor-pointer">What gets sent?</summary>
                  <p className="text-zinc-400 mt-2">
                    Tell users before enabling analytics. The client sends a public project ID, random run ID,
                    game universe ID, event type and sequence number. No account names or device IDs. The
                    endpoint uses IP addresses for temporary rate limits. Set{' '}
                    <code>_G.VoidHubAnalyticsOptOut = true</code> before starting to opt out.
                  </p>
                </details>
              </div>
              <div className={panel}>
                <strong>VoidHub · Project settings</strong>
                <p className="text-zinc-400 my-2 break-all">{d.id || 'No project yet'}</p>
                <p className="text-amber-200 text-xs">
                  Public IDs can be copied. Reports are estimates and can be inflated. Never paste an admin
                  password or server token here.
                </p>
                {d.id && (
                  <div className="flex gap-2 flex-wrap mt-4">
                    <button
                      className={btn}
                      disabled={busy}
                      onClick={() => change(d.paused ? 'resume' : 'pause')}
                    >
                      {d.paused ? 'Resume' : 'Pause'}
                    </button>
                    <button className={btn} disabled={busy} onClick={() => change('rotate')}>
                      Rotate ID
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 my-4">
                {(
                  [
                    ['Live runs', d.live],
                    ['Starts · ' + range + 'd', starts],
                    ['Total starts', d.all],
                  ] as const
                ).map(([title, num], i) => (
                  <div className={panel + (i === 2 ? ' col-span-2 sm:col-span-1' : '')} key={title}>
                    <div className="text-zinc-400 text-xs">{title}</div>
                    <strong className="block mt-2 text-2xl break-all">{num.toLocaleString()}</strong>
                  </div>
                ))}
              </div>
              {tab === 'Overview' ? (
                <div className={panel}>
                  <div className="flex justify-between gap-3 items-center flex-wrap">
                    <strong>Reported starts</strong>
                    <div className="flex gap-1">
                      {[1, 7, 14, 30].map((n) => (
                        <button
                          className={
                            'rounded-lg h-10 px-3 text-xs ' +
                            (n === range ? 'bg-white text-black' : 'text-zinc-300')
                          }
                          key={n}
                          onClick={() => {
                            period(n)
                            choose(null)
                          }}
                        >
                          {n === 1 ? 'Today' : n + 'd'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-zinc-400 mt-2">
                    {starts - before > 0 ? '+' : ''}
                    {starts - before} vs previous period · UTC
                  </p>
                  <div className="flex gap-1 items-end h-32 mt-4">
                    {days.map((b, i) => (
                      <button
                        key={b.date}
                        className="h-full flex-1 flex items-end justify-center"
                        onClick={() => choose(i)}
                        aria-label={b.date + ' · ' + b.starts + ' starts'}
                      >
                        <span
                          className={
                            'w-full max-w-12 rounded-t-md ' +
                            (!b.starts ? 'bg-zinc-700' : focus === b ? 'bg-emerald-300' : 'bg-zinc-200')
                          }
                          style={{ height: Math.max(3, (100 * b.starts) / max) + '%' }}
                        />
                      </button>
                    ))}
                  </div>
                  {focus && (
                    <p className="text-xs mt-3 text-zinc-300">
                      {focus.date} · {focus.starts} starts · {focus.beats} heartbeats · {focus.ends} stops
                    </p>
                  )}
                </div>
              ) : (
                <div className={panel}>
                  <strong>Live runs by game</strong>
                  {Object.entries(d.games).map(([id, n]) => (
                    <div key={id} className="flex justify-between py-3 text-sm">
                      <span>Universe {id}</span>
                      <strong>{n}</strong>
                    </div>
                  ))}
                  {!d.live && <p className="text-zinc-400 text-sm my-3">No recent check-ins.</p>}
                </div>
              )}
              <p className="text-xs mt-4 text-zinc-400">{last} · Refreshes every 20s</p>
              <p className="text-sm mt-2 text-zinc-300">
                Runs expire after 6½ minutes without a check-in. One person can start several runs. These
                self-reported numbers are separate from file requests.
              </p>
              {!d.id && (
                <button className={btn + ' mt-4'} onClick={() => set('Setup')}>
                  Set up reporting
                </button>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}
