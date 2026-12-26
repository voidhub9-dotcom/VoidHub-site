'use client'
import { useState, useEffect } from 'react'
import useSWR from 'swr'
import Link from 'next/link'
import {
  ArrowUp,
  ArrowDown,
  GripVertical,
  Plus,
  History,
  Radio,
  ChevronRight,
  TriangleAlert,
} from 'lucide-react'
import { StatStrip, inputCls } from './AdminUI'
import { defaults } from '@/lib/content'

async function read(url: string) {
  const r = await fetch(url, { cache: 'no-store' })
  if (!r.ok) throw Error('Could not load data')
  return r.json()
}
const panel =
  'rounded-2xl border border-white/10 bg-gradient-to-br from-zinc-900 to-black p-5 mb-6 text-sm text-zinc-200'
const button = 'btn-white h-10 px-5 text-sm'
export function Operations({
  games,
  working,
  today,
  offline,
}: {
  games: number | null
  today?:number
  working: number
  offline: boolean
}) {
  const { data: d, error } = useSWR('/api/admin/overview', read, { refreshInterval: 60000 })
  const [open, toggle] = useState(false)
  const issues = [
    offline && ['Service unavailable', '/admin/settings'],
    error && ['Could not refresh store metrics', '/admin/shop'],
    d?.maintenance && ['Maintenance mode is on', '/admin/settings#general'],
    d?.hits === null && ['Traffic history unavailable', '/admin/activity'],
    d?.unfilled > 0 && [
      d.unfilled + (d.unfilled === 1 ? ' paid order needs stock' : ' paid orders need stock'),
      '/admin/shop',
    ],
    d?.low > 0 && [d.low + (d.low === 1 ? ' plan' : ' plans') + ' with 3 or fewer keys', '/admin/shop'],
    games !== null &&
      games > working && [
        games - working + (games - working === 1 ? ' game updating' : ' games updating'),
        '/admin/games',
      ],
  ].filter(Boolean) as string[][]
  return (
    <>
      <StatStrip
        items={[
          { label: 'Activity', value: today?.toLocaleString() ?? '—', sub: 'today · UTC' },
          { label: 'Games', value: games ?? '—', sub: games === null ? 'checking' : working + ' working' },
          { label: 'Sales', value: d?.sales ?? '—', sub: 'fulfilled orders' },
          { label: 'Stock', value: d?.stock ?? '—', sub: 'available keys' },
        ]}
      />
      {issues.length > 0 && (
        <div className="my-4 grid gap-2 sm:grid-cols-2">
          {issues.map(([name, url]) => (
            <Link
              key={name}
              href={url}
              className="flex items-center gap-3 rounded-xl bg-amber-400/5 border border-amber-300/20 text-amber-200 p-3 text-sm"
            >
              <TriangleAlert size={16} />
              {name}
              <ChevronRight size={15} className="ml-auto" />
            </Link>
          ))}
        </div>
      )}
      <div
        className="fixed right-5 z-30 flex flex-col items-end gap-3"
        style={{ bottom: 'calc(22px + env(safe-area-inset-bottom))' }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') toggle(false)
        }}
      >
        {open && (
          <div className="rounded-2xl border border-zinc-700 bg-zinc-950 shadow-xl p-2 text-sm">
            {[
              ['Add game', 'games?action=add'],
              ['Key options', 'keys'],
              ['Store', 'shop'],
              ['Announcement', 'settings#branding'],
              ['History', 'activity'],
            ].map(([title, path]) => (
              <Link
                key={path}
                href={'/admin/' + path}
                className="block rounded-xl hover:bg-white/10 py-3 px-5"
              >
                {title}
              </Link>
            ))}
          </div>
        )}
        <button
          aria-label="Quick actions"
          aria-expanded={open}
          className="btn-white h-12 w-12 shadow-xl"
          onClick={() => toggle(!open)}
        >
          <Plus className={open ? 'rotate-45' : ''} />
        </button>
      </div>
    </>
  )
}

export function Timeline() {
  const { data, error, mutate } = useSWR('/api/admin/history', read, { refreshInterval: 60000 })
  const [busy, set] = useState(false)
  const [msg, say] = useState('')
  async function restore(id: string, name: string) {
    if (
      !confirm(
        'Restore ' +
          name +
          ' to the version before this edit? Current changes will be backed up. This reloads the page.',
      )
    )
      return
    set(true)
    try {
      const res = await fetch('/api/admin/history', { method: 'POST', body: JSON.stringify({ id }) })
      if (!res.ok) throw Error()
      location.reload()
    } catch {
      say('Restore failed. Refresh and retry.')
      set(false)
    }
  }
  return (
    <section className={panel}>
      <div className="flex gap-2 items-center mb-2">
        <History size={18} />
        <h2 className="font-semibold text-lg">Version history</h2>
        <button className="ml-auto text-xs underline" onClick={() => mutate()}>
          Refresh
        </button>
      </div>
      <p className="text-zinc-400 mb-3">
        Last 100 library and site edits across devices. Restore brings back the version before the selected
        change.
      </p>
      <div role="status">
        {msg ||
          (error ? 'History unavailable' : !data ? 'Loading…' : !data.length ? 'No versions saved yet.' : '')}
      </div>
      <ul className="max-h-80 overflow-auto">
        {Array.isArray(data) &&
          data.map((row) => (
            <li
              key={row.id}
              className="flex items-center gap-2 justify-between py-3 border-t border-white/10"
            >
              <div>
                <strong className="capitalize">{row.name.replaceAll('_', ' ')}</strong>
                <p className="text-xs text-zinc-400">{new Date(row.at).toLocaleString()}</p>
              </div>
              {row.initial ? (
                'Created'
              ) : (
                <button
                  className="btn-outline h-10 px-4"
                  disabled={busy}
                  onClick={() => restore(row.id, row.name)}
                >
                  Restore
                </button>
              )}
            </li>
          ))}
      </ul>
    </section>
  )
}
export function Editor() {
  const [draft, set] = useState<typeof defaults | null>(null)
  const [busy, lock] = useState(false)
  const [msg, say] = useState('')
  useEffect(() => {
    read('/api/public/content')
      .then((d) => set({ ...defaults, ...d }))
      .catch(() => say('Content unavailable. Reload to retry.'))
  }, [])
  async function save() {
    lock(true)
    try {
      const r = await fetch('/api/admin/content', { method: 'POST', body: JSON.stringify(draft) })
      if (!r.ok) throw Error()
      set(await r.json())
      say('Published')
    } catch {
      say('Publish failed. Try again.')
    } finally {
      lock(false)
    }
  }
  return (
    <section className={panel}>
      <h2 className="text-lg font-semibold mb-4 flex gap-2 items-center">
        <Radio size={18} /> Site announcements
      </h2>
      {draft && (
        <fieldset disabled={busy} className="grid gap-4">
          <label>
            Banner text
            <input
              className={inputCls}
              maxLength={160}
              placeholder="Leave blank to hide"
              value={draft.announcement}
              onChange={(e) => set({ ...draft, announcement: e.target.value })}
            />
          </label>
          {draft.announcement && (
            <div className="text-center bg-zinc-200 text-black rounded-xl p-3 break-words">
              {draft.announcement} →
            </div>
          )}
          <label>
            Banner destination
            <select
              className={inputCls}
              value={draft.destination}
              onChange={(e) => set({ ...draft, destination: e.target.value })}
            >
              {['/updates', '/games', '/shop', '/status', '/getkey', '/faq'].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label>
            Release notes
            <textarea
              maxLength={5000}
              className={inputCls + ' min-h-32 py-3'}
              value={draft.notes}
              onChange={(e) => set({ ...draft, notes: e.target.value })}
            />
          </label>
          <label>
            Expected return during maintenance (UTC)
            <input
              className={inputCls}
              type="datetime-local"
              value={draft.until.slice(0, 16)}
              onChange={(e) => set({ ...draft, until: e.target.value ? e.target.value + ':00Z' : '' })}
            />
          </label>
          <div>
            <button type="button" className={button} onClick={save}>
              {busy ? 'Publishing…' : 'Publish updates'}
            </button>
          </div>
        </fieldset>
      )}
      <p role="status">{msg}</p>
    </section>
  )
}
type Entry = { id: string; name: string }
export function Arrange({ games, onSaved }: { games: Entry[]; onSaved: () => void }) {
  const [list, set] = useState(games)
  const [msg, say] = useState('')
  const [busy, lock] = useState(false)
  useEffect(() => set(games), [games])
  function move(from: number, to: number) {
    if (!Number.isInteger(from) || busy || from < 0 || from >= list.length || to < 0 || to >= list.length)
      return
    const next = [...list]
    next.splice(to, 0, ...next.splice(from, 1))
    set(next)
    say('')
  }
  async function save() {
    lock(true)
    try {
      const r = await fetch('/api/admin/games', {
        method: 'PATCH',
        body: JSON.stringify({ order: list.map((g) => String(g.id)) }),
      })
      if (!r.ok) throw Error()
      say('Order saved')
      onSaved()
    } catch {
      say('Save failed. Refresh the library and try again.')
    } finally {
      lock(false)
    }
  }
  return (
    <details className={panel}>
      <summary className="font-semibold cursor-pointer">Arrange public library</summary>
      <div className="max-h-80 overflow-auto my-4">
        {list.map((g, i) => (
          <div
            key={g.id}
            draggable
            onDragStart={(e) => e.dataTransfer.setData('text/plain', String(i))}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              move(parseInt(e.dataTransfer.getData('text/plain')), i)
            }}
            className="flex items-center gap-2 border-t border-white/10 cursor-grab"
          >
            <GripVertical size={15} />
            <span className="flex-1">{g.name}</span>
            {[-1, 1].map((n) => (
              <button
                key={n}
                aria-label={'Move ' + g.name + (n < 0 ? ' up' : ' down')}
                className="p-3 disabled:opacity-30"
                disabled={!list[i + n]}
                onClick={() => move(i, i + n)}
              >
                {n < 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
              </button>
            ))}
          </div>
        ))}
      </div>
      <button className={button} disabled={busy} onClick={save}>
        Save order
      </button>{' '}
      <span role="status">{msg}</span>
    </details>
  )
}
