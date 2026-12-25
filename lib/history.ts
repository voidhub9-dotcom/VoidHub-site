import { randomUUID } from 'node:crypto'
import { r2GetJSON, r2PutJSON, r2ReadTextResult, r2List, r2Put, r2Delete } from './r2'
import { GAMES_FILE } from './games-file'

export const libraryPath = 'files/' + GAMES_FILE
const paths: Record<string, string> = { games: libraryPath }
for (const name of ['site_links', 'key_page', 'executors', 'discord', 'tagline', 'maintenance', 'content']) {
  paths[name] = 'kv/voidhub__' + name + '.txt'
}
type Version = { path: string; value: string | null }
const prefix = 'site-history/'
export async function withHistory(path: string, next: string, write: () => Promise<boolean>) {
  const name = Object.keys(paths).find((k) => paths[k] === path)
  if (!name) return write()
  const current = await r2ReadTextResult(path)
  if (current.status === 'unavailable') return false
  const value = current.status === 'found' ? current.value : null
  if (value === next) return true
  const id =
    prefix +
    (9999999999999 - Date.now()) +
    '-' +
    name +
    (value === null ? '-new-' : '-') +
    randomUUID() +
    '.json'
  if (!(await r2PutJSON(id, { path, value }))) return false
  let saved = false
  try {
    saved = await write()
    return saved
  } finally {
    if (!saved) await r2Delete(id)
  }
}
export async function history() {
  const rows = await r2List(prefix)
  return rows
    .flatMap(({ key }) => {
      const match = /^site-history\/(\d+)-([a-z_]+)-(new-)?[0-9a-f-]+\.json$/.exec(key)
      return match && Object.prototype.hasOwnProperty.call(paths, match[2])
        ? [{ id: key, initial: !!match[3], at: 9999999999999 - Number(match[1]), name: match[2] }]
        : []
    })
    .sort((a, b) => b.at - a.at)
    .slice(0, 100)
}
export async function restore(id: string) {
  const entry = (await history()).find((v) => v.id === id)
  if (!entry) return false
  const old = await r2GetJSON<Version | null>(id, null)
  if (!old || old.path !== paths[entry.name] || typeof old.value !== 'string') return false
  const { path, value } = old
  return withHistory(path, value, () =>
    r2Put(path, value, path === libraryPath ? 'application/json' : 'text/plain'),
  )
}
