export const metricsPath = 'metrics/v1/servers.json'
export const credentialPath = 'metrics/v1/credential.txt'
export const pinPath = 'metrics/v1/release.txt'
export const freshMs = 100000
type Report = { server: string; game: string; seq: number; players: number; starts: number }
type Entry = Report & { at: number }
type State = { starts: number; servers: Record<string, Entry> }
export const empty = (): State => ({ starts: 0, servers: {} })
export function valid(x: any): x is Report {
  return (
    !!x &&
    typeof x.server === 'string' &&
    /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x.server) &&
    typeof x.game === 'string' &&
    /^[0-9]{1,20}$/.test(x.game) &&
    Number.isSafeInteger(x.players) &&
    x.players >= 0 &&
    x.players <= 1000 &&
    Number.isSafeInteger(x.starts) &&
    x.starts > 0 &&
    x.starts <= 10000000 &&
    Number.isSafeInteger(x.seq) &&
    x.seq > 0
  )
}
export function ingest(state: State, report: Report, now: number) {
  if (!valid(report)) throw Error('Invalid heartbeat')
  const { server, game, seq, starts, players } = report
  const old = state.servers[server]
  if (old && (old.seq >= seq || old.game !== game || old.starts > starts)) return false
  for (const [id, item] of Object.entries(state.servers)) {
    if (id !== server && now - item.at > 86400000) delete state.servers[id]
  }
  if (!old && Object.keys(state.servers).length >= 10000) throw Error('Metrics capacity reached')
  state.starts += starts - (old?.starts || 0)
  state.servers[server] = { server, game, seq, players, starts, at: now }
  return true
}
export function summarize(state: State, now: number) {
  const games: Record<string, number> = {}
  let players = 0,
    servers = 0
  for (const row of Object.values(state.servers)) {
    if (now - row.at >= freshMs) continue
    players += row.players
    servers++
    games[row.game] = (games[row.game] || 0) + row.players
  }
  return { players, servers, starts: state.starts, games }
}
