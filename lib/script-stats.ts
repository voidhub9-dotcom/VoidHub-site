// A public project ID is a routing label, never an admin credential.
export const key = 'metrics/v2/script-stats.json'
export const day = 86400000
export const timeout = 390000
type Session = { last: number; seq: number; game: string; ended: boolean }
type Bucket = { starts: number; beats: number; ends: number }
export type Stats = {
  id: string
  paused: boolean
  created: number
  all: number
  last: number
  sessions: Record<string, Session>
  days: Record<string, Bucket>
  hours?: Record<string, number>
  hourlySince?: number
}
export function empty(): Stats {
  return { id: '', paused: false, created: 0, all: 0, last: 0, sessions: {}, days: {} }
}
type Event = { project: string; run: string; game: string; seq: number; kind: 'start' | 'beat' | 'end' }
export function valid(x: any): x is Event {
  return (
    !!x &&
    typeof x.project === 'string' &&
    /^vh_[0-9a-f]{32}$/.test(x.project) &&
    typeof x.run === 'string' &&
    /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x.run) &&
    typeof x.game === 'string' &&
    /^\d{1,20}$/.test(x.game) &&
    Number.isSafeInteger(x.seq) &&
    x.seq >= 0 &&
    (x.kind === 'start' ? x.seq === 0 : (x.kind === 'beat' || x.kind === 'end') && x.seq > 0)
  )
}
export const date = (at: number) => new Date(at).toISOString().slice(0, 10)
export function apply(s: Stats, x: Event, now: number) {
  if (!valid(x)) return 400
  if (s.id !== x.project || s.paused) return 403
  const id = x.run.toLowerCase()
  const prev = s.sessions[id]
  if (prev && (prev.ended || prev.seq >= x.seq || prev.game !== x.game)) return 208
  if (!prev && x.kind !== 'start') return 410
  if (prev && x.kind === 'beat' && now - prev.last < 240000) return 208
  for (const [k, r] of Object.entries(s.sessions)) if (k !== id && now - r.last > day) delete s.sessions[k]
  if (!prev && Object.keys(s.sessions).length >= 20000) return 429
  const cutoff = date(now - 59 * day)
  for (const k of Object.keys(s.days)) if (k < cutoff) delete s.days[k]
  const bucket = (s.days[date(now)] ??= { starts: 0, beats: 0, ends: 0 })
  if (x.kind === 'start') {
    s.all++
    bucket.starts++
    const hour = new Date(now).toISOString().slice(0, 13)
    const hours = (s.hours ??= {})
    s.hourlySince ??= now
    const oldest = new Date(now - day).toISOString().slice(0, 13)
    for (const h of Object.keys(hours)) if (h < oldest) delete hours[h]
    hours[hour] = (hours[hour] || 0) + 1
  } else if (x.kind === 'beat') bucket.beats++
  else bucket.ends++
  s.last = now
  s.sessions[id] = { last: now, seq: x.seq, game: x.game, ended: x.kind === 'end' }
  return 204
}
export function report(s: Stats, now: number) {
  const games: Record<string, number> = {}
  let live = 0
  for (const r of Object.values(s.sessions)) {
    if (s.paused || r.ended || now - r.last >= timeout) continue
    live++
    games[r.game] = (games[r.game] || 0) + 1
  }
  const days = Array.from({ length: 60 }, (_, i) => {
    const stamp = date(now - (59 - i) * day)
    return { date: stamp, ...(s.days[stamp] || { starts: 0, beats: 0, ends: 0 }) }
  })
  return {
    hours: s.hours,
    hourlySince: s.hourlySince,
    id: s.id,
    created: s.created,
    paused: s.paused,
    all: s.all,
    last: s.last,
    days,
    live,
    games,
  }
}
