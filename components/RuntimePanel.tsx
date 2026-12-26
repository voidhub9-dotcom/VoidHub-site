'use client'
import { useState } from 'react'
import useSWR from 'swr'
import { Activity, Radio, ShieldCheck } from 'lucide-react'

const endpoint = '/api/admin/runtime'
const snippet = 'require(game:GetService("ServerScriptService").VoidMetrics)()'
type Stats = {
  players: number
  servers: number
  starts: number
  configured: boolean
  pin: string
  games: Record<string, number>
}
const action = 'btn-outline h-10 px-4 text-xs'
export default function RuntimePanel() {
  const { data, error, mutate } = useSWR<Stats>(
    endpoint,
    async (url: string) => {
      const response = await fetch(url, { cache: 'no-store' })
      if (!response.ok) throw Error()
      return response.json()
    },
    { refreshInterval: 15000 },
  )
  const [token, setToken] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [hash, setHash] = useState('')
  async function change(body: { action: string; hash?: string }, question: string) {
    if (!confirm(question)) return
    setBusy(true)
    setMessage('')
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw Error()
      const saved = await res.json()
      if (saved.token) setToken(saved.token)
      await mutate()
      setMessage('Saved')
    } catch {
      setMessage('Unable to confirm changes. Refresh before trying again.')
    } finally {
      setBusy(false)
    }
  }
  async function fileSelected(file?: File) {
    setHash('')
    if (!file) return
    try {
      const bytes = new TextEncoder().encode(await file.text())
      const digest = await crypto.subtle.digest('SHA-256', bytes)
      setHash(Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join(''))
    } catch {
      setMessage('Unable to read the selected file.')
    }
  }
  return (
    <section className="request-analytics mb-6" aria-label="Server activity">
      <div className="request-analytics-head">
        <div>
          <p className="request-eyebrow">
            <Radio size={15} /> SERVER REPORTS
          </p>
          <h3>Live activity</h3>
        </div>
        <button className={action} onClick={() => mutate()}>
          Refresh
        </button>
      </div>
      {error && (
        <p role="alert" className="text-amber-300">
          Live data unavailable. Previous values may be stale.
        </p>
      )}
      <div className="grid grid-cols-3 gap-2 my-5">
        {(
          [
            ['Players', data?.players],
            ['Servers', data?.servers],
            ['Starts', data?.starts],
          ] as const
        ).map(([label, n]) => (
          <div key={label} className="min-w-0 p-3 md:p-5 bg-white/5 rounded-xl">
            <div className="text-xs text-zinc-400">{label}</div>
            <strong className="block mt-2 text-xl md:text-3xl break-all">
              {data?.configured ? n?.toLocaleString() : '—'}
            </strong>
          </div>
        ))}
      </div>
      <p className="text-sm text-zinc-400">
        {data && !data.configured ? 'Connect a Roblox server to start collecting reports. ' : ''}Players are
        the population of servers reporting in the last 100 seconds. Starts count calls to the reporting
        module, including repeated runs.
      </p>
      {Object.entries(data?.games || {}).map(([id, count]) => (
        <div key={id} className="flex justify-between py-2 text-sm">
          <span>Universe {id}</span>
          <span>{count} players</span>
        </div>
      ))}
      <details className="mt-5 border-t border-white/10 pt-4 text-sm">
        <summary className="cursor-pointer">
          <Activity size={16} className="inline mr-2" />
          Connect a server
        </summary>
        <ol className="my-4 list-decimal pl-5 space-y-3 text-zinc-300">
          <li>
            Create a reporting token and save it in Creator Hub as <code>VOID_METRICS</code> for
            www.voidon.top. Enable HTTP requests in your experience.
          </li>
          <li>
            Paste the{' '}
            <a className="underline" href="/sdk/VoidMetrics.lua" download>
              VoidMetrics module
            </a>{' '}
            into one ModuleScript named VoidMetrics in ServerScriptService.
          </li>
          <li>
            Add this line once at the top of each server script you want to count. Leave it out of any wrapper
            that calls the same script.
          </li>
        </ol>
        <code className="block p-3 bg-black rounded-lg break-all select-all">{snippet}</code>
        <div className="flex gap-2 flex-wrap my-3">
          <button
            className={action}
            onClick={() =>
              navigator.clipboard
                .writeText(snippet)
                .then(() => setMessage('Line copied'))
                .catch(() => setMessage('Select the line to copy it.'))
            }
          >
            Copy line
          </button>
          <button
            disabled={busy || !data || !!error}
            className={action}
            onClick={() =>
              change(
                { action: 'rotate' },
                'Create a server token? This replaces any existing reporting token immediately.',
              )
            }
          >
            {data?.configured ? 'Rotate token' : 'Create token'}
          </button>
        </div>
        {token && (
          <div className="border border-amber-400/40 rounded-lg p-4">
            Save this token now. It is shown once.
            <code className="block select-all break-all py-4">{token}</code>
            <button className={action} onClick={() => setToken('')}>
              Dismiss token
            </button>
          </div>
        )}
      </details>
      <details className="mt-4 border-t border-white/10 pt-4 text-sm">
        <summary className="cursor-pointer">
          <ShieldCheck size={16} className="inline mr-2" />
          Release integrity · {data ? (data.pin ? 'Pinned' : 'Off') : '—'}
        </summary>
        <p className="my-3 text-zinc-300">
          Select a trusted copy of the exact Lua source, including line endings. Your browser calculates its
          SHA-256 locally. Both loader paths will refuse any other version, including fallback content. Update
          the pin when releasing changes.
        </p>
        {data?.pin && <code className="block break-all my-3">Active · {data.pin}</code>}
        <input
          type="file"
          aria-label="Trusted release file"
          className="max-w-full"
          onChange={(e) => fileSelected(e.target.files?.[0])}
        />
        {hash && <code className="block break-all my-3">Selected · {hash}</code>}
        <div className="flex gap-3 flex-wrap mt-4">
          <button
            className={action}
            disabled={busy || !hash || !data || !!error}
            onClick={() =>
              change(
                { action: 'pin', hash },
                'Enforce this exact file on both loader routes? A mismatch will stop delivery.',
              )
            }
          >
            Pin release
          </button>
          {data?.pin && (
            <button
              className={action}
              disabled={busy}
              onClick={() => change({ action: 'pin', hash: '' }, 'Turn off release checking?')}
            >
              Remove pin
            </button>
          )}
        </div>
      </details>
      <p role="status" className="text-sm mt-3">
        {message}
      </p>
    </section>
  )
}
