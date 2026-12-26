'use client'
import RuntimePanel from './RuntimePanel'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIcon, AlertIcon, RefreshIcon, ClockIcon, BarChartIcon } from '@/components/Icons'
import type { AnalyticsSummary } from '@/lib/analytics'

type Point = { label: string; shortLabel: string; count: number }
const number = (value: number) => value.toLocaleString()
const utcTime = (value: string) => new Date(value).toLocaleTimeString('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit' })
const dayLabel = (value: string) => new Date(`${value}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', month: 'short', day: 'numeric' })

function validSummary(value: unknown): value is AnalyticsSummary {
  if (!value || typeof value !== 'object') return false
  const d = value as Record<string, unknown>
  const count = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
  return ['total', 'today', 'yesterday', 'last7', 'last30'].every(key => count(d[key])) &&
    d.measurement === 'loader_requests' && d.accuracy === 'best_effort' &&
    (d.source === 'r2' || d.source === 'local') && typeof d.hasData === 'boolean' &&
    typeof d.generatedAt === 'string' && Number.isFinite(Date.parse(d.generatedAt)) &&
    Array.isArray(d.daily) && d.daily.length === 30 && d.daily.every(p => p && typeof p.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.date) && Number.isFinite(Date.parse(p.date)) && count(p.count)) &&
    Array.isArray(d.hourly) && d.hourly.length === 24 && d.hourly.every(p => p && typeof p.timestamp === 'string' && Number.isFinite(Date.parse(p.timestamp)) && count(p.count))
}

function RequestChart({ data }: { data: Point[] }) {
  const [selected, setSelected] = useState<number | null>(null)
  const highest = Math.max(...data.map(point => point.count), 0)
  const ceiling = Math.max(4, Math.ceil(highest / 4) * 4)
  const active = selected === null ? null : data[selected]
  const labelEvery = data.length > 14 ? 4 : 2
  return (
    <div className="request-chart">
      <div className="request-chart-readout" aria-live="polite">
        <span>{active ? active.label : 'Select a bar for details'}</span>
        <strong>{active ? `${number(active.count)} requests` : 'All times UTC'}</strong>
      </div>
      <div className="request-chart-plot">
        <div className="request-chart-axis" aria-hidden="true">{[1, .75, .5, .25, 0].map(f => <span key={f}>{number(ceiling * f)}</span>)}</div>
        <div className="request-chart-body">
          <div className="request-chart-grid" aria-hidden="true">{[0,1,2,3,4].map(i => <span key={i} />)}</div>
          <div className="request-chart-bars" role="group" aria-label="Recorded loader requests by UTC period">
            {data.map((point, index) => (
              <button type="button" key={point.label} aria-label={`${point.label}: ${number(point.count)} requests`} aria-pressed={selected === index}
                onFocus={() => setSelected(index)} onMouseEnter={() => setSelected(index)} onClick={() => setSelected(index)}
                className={`request-chart-bar ${selected === index ? 'is-selected' : ''}`}>
                <span style={{ height: `${point.count / ceiling * 100}%` }} />
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="request-chart-labels" aria-hidden="true">{data.map((point, index) => <span key={point.label}>{index % labelEvery === 0 ? point.shortLabel : ''}</span>)}</div>
    </div>
  )
}

export default function LoaderAnalytics() {
  const [stats, setStats] = useState<AnalyticsSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [view, setView] = useState<'daily' | 'week' | 'hourly'>('week')
  const [clock, setClock] = useState(Date.now())
  const request = useRef<AbortController | null>(null)

  const load = useCallback(async () => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    let timedOut = false
    const timeout = setTimeout(() => { timedOut = true; controller.abort() }, 12000)
    try {
      const response = await fetch('/api/admin/analytics', {
        cache: 'no-store', signal: controller.signal,
        headers: {},
      })
      if (!response.ok) throw new Error(response.status === 401 ? 'Your session could not be authorised. Sign in again to load analytics.' : 'Analytics storage could not be read. No new totals are available.')
      const data: unknown = await response.json()
      if (!validSummary(data)) throw new Error('Analytics returned invalid data. Totals have not been updated.')
      if (controller.signal.aborted) return
      setStats(data); setError(''); setClock(Date.now())
    } catch (cause) {
      if (!controller.signal.aborted || timedOut) setError(timedOut ? 'Analytics timed out. Previous totals have not been replaced.' : cause instanceof Error ? cause.message : 'Analytics could not be loaded.')
    } finally {
      clearTimeout(timeout)
      if (!controller.signal.aborted || timedOut) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    const timer = setInterval(() => { setClock(Date.now()); if (!document.hidden) void load() }, 60000)
    const freshnessTimer = setInterval(() => setClock(Date.now()), 10000)
    return () => { clearInterval(timer); clearInterval(freshnessTimer); request.current?.abort() }
  }, [load])

  const stale = !!stats && (!!error || clock - Date.parse(stats.generatedAt) > 90000)
  const points: Point[] = !stats ? [] : view !== 'hourly'
    ? stats.daily.slice(view==='week'?-7:-30).map(p => ({ label: `${dayLabel(p.date)} ${p.date.slice(0,4)} UTC`, shortLabel: dayLabel(p.date), count: p.count }))
    : stats.hourly.map(p => ({ label: `${new Date(p.timestamp).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' })}, ${p.hour}:00 UTC`, shortLabel: `${p.hour}:00`, count: p.count }))
  const periodTotal = points.reduce((sum, point) => sum + point.count, 0)

  return (
    <><RuntimePanel/>
    <section className="request-analytics" aria-label="Loader request analytics" aria-busy={loading}>
      <div className="request-analytics-head">
        <div><p className="request-eyebrow"><BarChartIcon size={14} /> TRAFFIC INSIGHTS</p><h3>Loader requests</h3><p className="request-subtitle">Recorded requests to the loader endpoint. Successful execution is not verified.</p></div>
        <span className={`request-freshness ${error || stale ? 'is-stale' : ''}`}><ClockIcon size={13} />{loading ? 'Fetching…' : error ? stats ? 'Stale data' : 'Unavailable' : stale ? 'Stale data' : 'Updated'}</span>
      </div>

      {error && <div className="request-error" role="alert"><AlertIcon size={17} /><div><strong>{stats ? 'Refresh failed · previous snapshot shown' : 'Analytics unavailable'}</strong><p>{error}</p></div></div>}

      <div className="request-metrics">
        <div className="request-metric-primary"><span>Today so far <small>UTC</small></span><strong>{stats ? number(stats.today) : '—'}</strong><p>{stats ? `${number(stats.yesterday)} recorded yesterday` : loading ? 'Reading stored counts…' : 'No stored totals available'}</p></div>
        {([['Last 7 days', stats?.last7], ['Last 30 days', stats?.last30], ['All time', stats?.total]] as const).map(([label, value]) => <div key={label}><span>{label}</span><strong>{value === undefined ? '—' : number(value)}</strong></div>)}
      </div>

      <div className="request-chart-toolbar">
        <div><span className="request-eyebrow">REQUEST HISTORY</span><p>{stats ? `${number(periodTotal)} in the ${view === 'daily' ? 'last 30 UTC days' : view==='week' ? 'last 7 UTC days' : 'last 24 hourly buckets'}` : 'Waiting for stored data'}</p></div>
        <div className="request-chart-controls"><div role="group" aria-label="Chart period">{([['hourly','24h'],['week','7d'],['daily','30d']] as const).map(([value,label]) => <button key={value} type="button" onClick={() => setView(value)} aria-pressed={view === value}>{label}</button>)}</div><button type="button" onClick={() => void load()} disabled={loading} aria-label="Refresh analytics"><RefreshIcon size={16} className={loading ? 'animate-spin' : ''} /></button></div>
      </div>

      {stats && periodTotal > 0 ? <RequestChart key={view} data={points} /> : <div className="request-chart-empty" role="status"><ActivityIcon size={25} /><strong>{loading && !stats ? 'Loading request history' : !stats ? 'No data available' : 'No recorded requests in this period'}</strong><p>{stats ? 'This chart stays empty until requests are recorded. Older totals may still appear above.' : 'Totals and bars appear only after a valid storage response.'}</p></div>}

      <div className="request-analytics-foot"><span>{stats ? `Fetched ${utcTime(stats.generatedAt)} UTC · ${stats.source === 'r2' ? 'Cloudflare R2' : 'Local development storage'}` : 'Storage not yet confirmed'}</span><span>Refreshes every minute while visible</span></div>
      <details className="request-method"><summary>What this measures</summary><p>These are best-effort loader request counts, including historical records. Requests can include retries and automated traffic. They do not prove the script ran successfully or identify unique users. Concurrent updates may be undercounted. No successful-execution estimate is generated from these totals.</p></details>
    </section></>
  )
}
