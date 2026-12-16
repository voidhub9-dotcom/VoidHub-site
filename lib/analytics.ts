/** Best-effort loader request counts. These do not verify client execution. */

import { kvSet, kvReadResult, KV_KEYS } from './kv'

export interface AnalyticsData {
  total: number
  days: Record<string, number>
  hours: Record<string, number>
}

const EMPTY: AnalyticsData = { total: 0, days: {}, hours: {} }

function utcDay(d = new Date()): string {
  return d.toISOString().slice(0, 10) // "2026-07-07"
}

function utcHour(d = new Date()): string {
  return d.toISOString().slice(0, 13) // "2026-07-07T14"
}

function prune(data: AnalyticsData): AnalyticsData {
  // Keep 30 days of daily buckets
  const dayCutoff = utcDay(new Date(Date.now() - 30 * 86400000))
  for (const key of Object.keys(data.days)) {
    if (key < dayCutoff) delete data.days[key]
  }
  // Keep 48 hours of hourly buckets
  const hourCutoff = utcHour(new Date(Date.now() - 48 * 3600000))
  for (const key of Object.keys(data.hours)) {
    if (key < hourCutoff) delete data.hours[key]
  }
  return data
}

export class AnalyticsReadError extends Error {
  constructor(public readonly code: 'STORAGE_UNAVAILABLE' | 'INVALID_DATA') {
    super(code === 'INVALID_DATA' ? 'Stored analytics could not be validated.' : 'Analytics storage is unavailable.')
  }
}

function validCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function validBuckets(value: unknown, pattern: RegExp): value is Record<string, number> {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.entries(value).every(([key, count]) => {
      const day = key.slice(0, 10)
      const date = new Date(`${day}T00:00:00Z`)
      return pattern.test(key) && Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === day && validCount(count)
    })
}

async function readSnapshot() {
  const result = await kvReadResult(KV_KEYS.ANALYTICS)
  if (result.status === 'unavailable') throw new AnalyticsReadError('STORAGE_UNAVAILABLE')
  if (result.status === 'missing') return { data: { ...EMPTY, days: {}, hours: {} }, source: result.source, hasData: false }
  try {
    const data: unknown = JSON.parse(result.value)
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid object')
    const parsed = data as Record<string, unknown>
    if (!validCount(parsed.total) ||
        !validBuckets(parsed.days, /^\d{4}-\d{2}-\d{2}$/) ||
        !validBuckets(parsed.hours, /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3])$/)) throw new Error('Invalid counts')
    if (Object.values(parsed.days).reduce((sum, n) => sum + n, 0) > parsed.total ||
        Object.values(parsed.hours).reduce((sum, n) => sum + n, 0) > parsed.total) throw new Error('Inconsistent totals')
    return { data: { total: parsed.total, days: parsed.days, hours: parsed.hours }, source: result.source, hasData: true }
  } catch {
    throw new AnalyticsReadError('INVALID_DATA')
  }
}

export async function readAnalytics(): Promise<AnalyticsData> {
  return (await readSnapshot()).data
}

/** Record one request. Best effort; concurrent read/modify/write updates can be lost. */
export async function recordLoaderHit(): Promise<void> {
  try {
    const data = await readAnalytics()
    if (data.total === Number.MAX_SAFE_INTEGER) return
    const day = utcDay()
    const hour = utcHour()
    data.total += 1
    data.days[day] = (data.days[day] || 0) + 1
    data.hours[hour] = (data.hours[hour] || 0) + 1
    await kvSet(KV_KEYS.ANALYTICS, JSON.stringify(prune(data)))
  } catch {
    /* analytics must never break the loader */
  }
}

/** Aggregated stats shape served to the admin dashboard. */
export interface AnalyticsSummary {
  total: number
  today: number
  yesterday: number
  last7: number
  last30: number
  /** Last 14 days, oldest first: [{ date: '2026-07-07', count: 12 }] */
  daily: { date: string; count: number }[]
  /** Last 24 hours, oldest first: [{ hour: '14', count: 3 }] */
  hourly: { hour: string; timestamp: string; count: number }[]
  generatedAt: string
  source: 'r2' | 'local'
  hasData: boolean
  measurement: 'loader_requests'
  accuracy: 'best_effort'
}

export async function summarizeAnalytics(): Promise<AnalyticsSummary> {
  const { data, source, hasData } = await readSnapshot()
  const now = new Date()
  const today = utcDay(now)
  const yesterday = utcDay(new Date(now.getTime() - 86400000))

  const daily: { date: string; count: number }[] = []
  for (let i = 13; i >= 0; i--) {
    const d = utcDay(new Date(now.getTime() - i * 86400000))
    daily.push({ date: d, count: data.days[d] || 0 })
  }

  const hourly: { hour: string; timestamp: string; count: number }[] = []
  for (let i = 23; i >= 0; i--) {
    const h = utcHour(new Date(now.getTime() - i * 3600000))
    hourly.push({ hour: h.slice(11), timestamp: `${h}:00:00Z`, count: data.hours[h] || 0 })
  }

  let last7 = 0
  let last30 = 0
  for (let i = 0; i < 30; i++) {
    const d = utcDay(new Date(now.getTime() - i * 86400000))
    const c = data.days[d] || 0
    if (i < 7) last7 += c
    last30 += c
  }

  return {
    generatedAt: now.toISOString(),
    source,
    hasData,
    measurement: 'loader_requests',
    accuracy: 'best_effort',
    total: data.total,
    today: data.days[today] || 0,
    yesterday: data.days[yesterday] || 0,
    last7,
    last30,
    daily,
    hourly,
  }
}
