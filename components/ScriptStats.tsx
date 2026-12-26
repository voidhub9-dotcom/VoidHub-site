'use client'
import { useState } from 'react'
import { Copy } from 'lucide-react'
import { snippet, clientUrl } from '@/lib/script-snippet'
import type { report } from '@/lib/script-stats'
const url = '/api/admin/script-stats'
const btn = 'btn-outline h-10 px-3 text-xs'
const panel = 'bg-white/[.035] border border-white/10 rounded-2xl p-4 min-w-0'
export default function ScriptSetup({
  d,
  mutate,
}: {
  d: ReturnType<typeof report>
  mutate: () => Promise<unknown>
}) {
  const [busy, lock] = useState(false)
  const [message, say] = useState('')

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
          ? 'Project ready. Copy the line below.'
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
  return (
    <div className="space-y-4 text-sm">
      <div className="grid md:grid-cols-3 gap-2">
        {[
          'Paste this line once at the top of each final script.',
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
              <a href={clientUrl} target="_blank" rel="noreferrer" className="text-zinc-300 self-center">
                Read client
              </a>
              <button
                className="btn-white h-10 px-4 text-xs"
                disabled={busy || d.paused}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(snippet(d.id))
                    say('Line copied.')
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
            className="my-4 p-4 bg-black rounded-xl text-xs leading-6 whitespace-pre-wrap break-all select-all"
          >
            {snippet(d.id)}
          </pre>
        ) : (
          <button className="btn-white h-11 px-4 my-4" disabled={busy} onClick={() => change('create')}>
            Create public project ID
          </button>
        )}
        <p role="status" className="text-emerald-300 mb-2">
          {message}
        </p>
        <p className="text-zinc-400">
          This line downloads and runs the VoidHub analytics client. It needs HttpGet and loadstring. Call{' '}
          <code className="text-white">vhStop()</code> when your script unloads. Otherwise reporting continues
          until its task stops.
        </p>
        <details className="mt-3">
          <summary className="cursor-pointer">What gets sent?</summary>
          <p className="text-zinc-400 mt-2">
            Tell users before enabling analytics. The client sends a public project ID, random run ID, game
            universe ID, event type and sequence number. No account names or device IDs. The endpoint uses IP
            addresses for temporary rate limits. Set <code>_G.VoidHubAnalyticsOptOut = true</code> before
            starting to opt out.
          </p>
        </details>
      </div>
      <div className={panel}>
        <strong>VoidHub · Project settings</strong>
        <p className="text-zinc-400 my-2 break-all">{d.id || 'No project yet'}</p>
        <p className="text-amber-200 text-xs">
          Public IDs can be copied. Reports are estimates and can be inflated. Never paste an admin password
          or server token here.
        </p>
        {d.id && (
          <div className="flex gap-2 flex-wrap mt-4">
            <button className={btn} disabled={busy} onClick={() => change(d.paused ? 'resume' : 'pause')}>
              {d.paused ? 'Resume' : 'Pause'}
            </button>
            <button className={btn} disabled={busy} onClick={() => change('rotate')}>
              Rotate ID
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
