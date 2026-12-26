'use client'
import { useState } from 'react'
import useSWR from 'swr'
import { Activity, Code2, Gamepad2, Radio, RefreshCw, Server } from 'lucide-react'
import type { combine } from '@/lib/activity'
import type { report } from '@/lib/script-stats'
import ScriptSetup from './ScriptStats'
import RuntimePanel from './RuntimePanel'

type Feed = { activity: ReturnType<typeof combine>; scripts: ReturnType<typeof report>; generatedAt: string }
async function read(path: string) {
  const res = await fetch(path, { cache: 'no-store' })
  if (!res.ok) throw Error('Data unavailable')
  return res.json()
}
export function useActivity() {
  return useSWR<Feed>('/api/admin/analytics', read, {
    refreshInterval: 15000,
    revalidateOnFocus: true,
    focusThrottleInterval: 1000,
    revalidateOnReconnect: true,
    errorRetryInterval: 15000,
  })
}
const fmt = (n: number) => n.toLocaleString('en-US')
const tabs = [
  ['Overview', Activity],
  ['Live', Radio],
  ['Setup', Code2],
  ['Servers', Server],
] as const
type Tab = (typeof tabs)[number][0]
function Games({
  scripts,
  short = false,
  show,
}: {
  scripts: Feed['scripts']
  short?: boolean
  show: () => void
}) {
  const sorted = Object.entries(scripts.games).sort((a, b) => b[1] - a[1])
  const ids = sorted
    .slice(0, 50)
    .map(([id]) => id)
    .filter((id) => /^\d{1,16}$/.test(id))
    .sort()
    .join(',')
  const { data } = useSWR<Record<string, { name?: string; icon?: string }>>(
    ids ? '/api/admin/live-games?ids=' + ids : null,
    read,
    { dedupingInterval: 300000, refreshInterval: 900000, keepPreviousData: true },
  )
  const [limit, more] = useState(20)
  return (
    <div className="vh-games">
      <div className="vh-row">
        <h3>{short ? 'Live by game' : 'Active sessions'}</h3>
        {short ? (
          <button onClick={show}>View all</button>
        ) : (
          <small>
            {sorted.length} {sorted.length === 1 ? 'game' : 'games'}
          </small>
        )}
      </div>
      {!sorted.length && <p>{scripts.paused ? 'Reporting paused.' : 'Waiting for a script to check in.'}</p>}
      {sorted.slice(0, short ? 4 : limit).map(([id, count]) => {
        const info = data?.[id],
          share = (count / scripts.live) * 100
        return (
          <div className="vh-game" key={id}>
            <div className="vh-thumb">
              <Gamepad2 size={21} />
              {info?.icon && (
                <img
                  alt=""
                  src={info.icon}
                  onError={(e) => {
                    e.currentTarget.hidden = true
                  }}
                />
              )}
            </div>
            <div>
              <div className="vh-row">
                <strong title={info?.name || id}>{info?.name || 'Game ' + id}</strong>
                <b>{fmt(count)}</b>
              </div>
              <div className="vh-meter">
                <div>
                  <i style={{ width: share + '%' }} />
                </div>
                <small>{share < 0.1 ? '<0.1' : Number(share.toFixed(1))}%</small>
              </div>
            </div>
          </div>
        )
      })}
      {!short && sorted.length > limit && (
        <button className="btn-outline px-4 h-10" onClick={() => more(limit + 20)}>
          Show more
        </button>
      )}
    </div>
  )
}
function Chart({ feed }: { feed: Feed }) {
  const [range, set] = useState(7)
  const [active, select] = useState<string | null>(null)
  const stats = feed.activity
  const data = range === 1 ? stats.hourly : stats.daily.slice(-range)
  const peak = Math.max(1, ...data.map((d) => d.total))
  const current = data.find((d) => d.date === active) || data[data.length - 1]
  const label = (date: string) =>
    range === 1
      ? date.slice(11, 13) + ':00'
      : new Date(date + 'T00:00Z').toLocaleDateString('en-GB', {
          timeZone: 'UTC',
          day: 'numeric',
          month: 'short',
        })
  const sum = data.reduce((n, d) => n + d.total, 0)
  const partial =
    range === 1 &&
    stats.starts > 0 &&
    (!feed.scripts.hourlySince || feed.scripts.hourlySince > Date.parse(data[0].date))
  return (
    <div className="vh-chart">
      <div className="vh-row">
        <h3>Activity</h3>
        <div className="vh-period">
          {[1, 7, 30].map((n) => (
            <button
              key={n}
              aria-pressed={range === n}
              onClick={() => {
                set(n)
                select(null)
              }}
            >
              {n === 1 ? '24h' : n + 'd'}
            </button>
          ))}
        </div>
      </div>
      <div className="vh-sum">
        {fmt(sum)} <small>events · UTC</small>
      </div>
      <div className="vh-plot">
        {data.map((d) => (
          <button
            key={d.date}
            aria-label={label(d.date) + ' · ' + fmt(d.total) + ' events'}
            aria-pressed={d === current}
            onFocus={() => select(d.date)}
            onMouseEnter={() => select(d.date)}
            onClick={() => select(d.date)}
          >
            <span style={{ height: Math.max(1.6, (100 * d.total) / peak) + '%' }}>
              <i style={{ height: (d.total ? (100 * d.starts) / d.total : 0) + '%' }} />
            </span>
          </button>
        ))}
      </div>
      <div className="vh-row vh-axis">
        {[0, Math.floor(data.length / 2), data.length - 1].map((i) => (
          <small key={i}>{label(data[i].date)}</small>
        ))}
      </div>
      <div className="vh-key">
        <b>{label(current.date)}</b>
        <span>Requests {fmt(current.requests)}</span>
        <span>Starts {fmt(current.starts)}</span>
      </div>
      {partial && <p>Hourly starts are available from the tracking update onward.</p>}
    </div>
  )
}
export default function LoaderAnalytics({ feed }: { feed: ReturnType<typeof useActivity> }) {
  const { data, error, isValidating, mutate } = feed
  const [tab, set] = useState<Tab>('Overview')
  const s = data?.scripts,
    a = data?.activity
  return (
    <section className="vh-analytics" aria-label="Script analytics">
      <header className="vh-row">
        <h2>Analytics</h2>
        <button className="vh-sync" aria-label="Refresh analytics" onClick={() => void mutate()}>
          <RefreshCw size={13} className={isValidating ? 'animate-spin' : ''} />
          {error ? 'Retry' : 'Auto · 15s'}
        </button>
      </header>
      <div className="vh-metrics">
        <button onClick={() => set('Live')}>
          <small>
            <i /> Live runs
          </small>
          <strong>{s ? fmt(s.live) : '—'}</strong>
        </button>

        <div>
          <small>7 days</small>
          <strong>{a ? fmt(a.last7) : '—'}</strong>
        </div>
        <div>
          <small>30 days</small>
          <strong>{a ? fmt(a.last30) : '—'}</strong>
        </div>
        <div>
          <small>All events</small>
          <strong>{a ? fmt(a.total) : '—'}</strong>
        </div>
      </div>
      <nav aria-label="Analytics sections">
        {tabs.map(([name, Icon]) => (
          <button key={name} onClick={() => set(name)} aria-pressed={tab === name}>
            <Icon size={15} />
            {name}
          </button>
        ))}
      </nav>
      {error && (
        <p role="alert" className="text-amber-300">
          Refresh failed. {data ? 'Showing the previous snapshot.' : ''}
        </p>
      )}
      {tab === 'Servers' ? (
        <RuntimePanel />
      ) : !data || !s || !a ? (
        <p>{error ? 'Data unavailable' : 'Loading activity…'}</p>
      ) : tab === 'Setup' ? (
        <ScriptSetup d={s} mutate={mutate} />
      ) : (
        <>
          {s.paused && <p>Reporting paused. Resume in Setup.</p>}
          {!s.id && (
            <button onClick={() => set('Setup')} className="btn-outline h-10 px-4">
              Connect your scripts
            </button>
          )}
          {tab === 'Live' ? (
            <Games scripts={s} show={() => set('Live')} />
          ) : (
            <div className="vh-split">
              <Chart feed={data} />
              <Games scripts={s} short show={() => set('Live')} />
            </div>
          )}
          <footer>
            <details>
              <summary>
                {fmt(a.requests)} requests + {fmt(a.starts)} starts
              </summary>
              <p>
                Activity counts loader requests and reported script starts. A run can generate both.
                Heartbeats only maintain the live count. Sessions expire after 6½ minutes without a report.
                One person can have multiple sessions.
              </p>
            </details>
            <small>Updated {new Date(data.generatedAt).toLocaleTimeString('en-GB')}</small>
          </footer>
        </>
      )}
    </section>
  )
}
