'use client'

import { useCallback, useEffect, useState } from 'react'
import { useToast } from '@/components/Toast'
import { PageHead, Section, Badge, Switch, Empty, btnDanger } from '@/components/AdminUI'
import { CopyIcon, ShieldIcon } from '@/components/Icons'

function adminKey() {
  if (typeof window === 'undefined') return ''
  return localStorage.getItem('voidhub_password') || ''
}

type Group = { id: string; label: string; desc: string }
type Client = { sessionId: string; name: string; version: string; firstSeen: number; lastSeen: number; calls: number; ip: string }
type Ev = { t: number; sessionId: string; client: string; type: string; tool?: string; detail?: string; ms?: number; ip: string }
type Data = {
  config: { enabled: boolean; permissions: Record<string, boolean> }
  groups: Group[]; clients: Client[]; events: Ev[]
  endpoint: string; keyConfigured: boolean; keyHint: string; now: number
}

function ago(t: number, now: number) {
  const s = Math.max(0, Math.round((now - t) / 1000))
  if (s < 5) return 'just now'
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}

const TONE: Record<string, 'good' | 'bad' | 'warn' | 'neutral'> = { tool: 'good', connect: 'neutral', denied: 'warn', error: 'bad', unauthorized: 'bad' }

export default function McpPage() {
  const { showToast } = useToast()
  const [data, setData] = useState<Data | null>(null)
  const [live, setLive] = useState(true)
  const [err, setErr] = useState('')
  const [tick, setTick] = useState(0)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/mcp', { headers: { 'x-admin-key': adminKey() }, cache: 'no-store' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setData(await res.json()); setErr('')
    } catch (e: any) { setErr(e.message || 'Failed to load') }
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!live) return
    const i = setInterval(() => { load(); setTick(x => x + 1) }, 3000)
    return () => clearInterval(i)
  }, [live, load])

  const save = async (payload: object) => {
    const res = await fetch('/api/admin/mcp', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey() }, body: JSON.stringify(payload),
    })
    if (!res.ok) { showToast('Could not save', 'error'); return }
    showToast('Saved — applies instantly', 'success'); load()
  }

  const copy = (text: string, msg: string) => { navigator.clipboard.writeText(text); showToast(msg, 'success') }

  const now = data?.now ? data.now + tick * 3000 : Date.now()
  const online = (c: Client) => (data ? data.now : now) - c.lastSeen < 5 * 60 * 1000

  return (
    <div className="max-w-6xl mx-auto">
      <PageHead
        eyebrow="Manage"
        title="MCP access"
        subtitle="Let an AI manage the site through MCP. See who is connected, what they do live, and control exactly what they are allowed to touch."
        actions={
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-2 text-xs text-[#8a8a8a]">
              <span className={`w-2 h-2 rounded-full ${live ? 'bg-success animate-pulse' : 'bg-[#444]'}`} /> {live ? 'Live' : 'Paused'}
            </span>
            <button onClick={() => setLive(l => !l)} className="btn-outline h-10 px-4 text-sm">{live ? 'Pause' : 'Resume'}</button>
          </div>
        }
      />

      {err && <p className="mb-4 text-sm text-danger">Could not load MCP data: {err}</p>}

      <Section
        title="Master switch"
        badge={data && <Badge tone={data.config.enabled ? 'good' : 'bad'}>{data.config.enabled ? 'On' : 'Off'}</Badge>}
        description="Turn off to instantly reject every MCP request, whatever the key. Use this if something looks wrong."
        actions={data && <Switch checked={data.config.enabled} onChange={v => save({ enabled: v })} label="MCP enabled" />}
        className="mb-6"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="font-gmono text-[0.62rem] uppercase tracking-[0.18em] text-[#6b6b6b] mb-2">Server URL</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg border border-[#1f1f1f] bg-black px-3 py-2 font-gmono text-sm text-white">{data?.endpoint || '…'}</code>
              <button className="btn-outline h-9 px-3" onClick={() => data && copy(data.endpoint, 'URL copied')} aria-label="Copy URL"><CopyIcon size={14} /></button>
            </div>
          </div>
          <div>
            <p className="font-gmono text-[0.62rem] uppercase tracking-[0.18em] text-[#6b6b6b] mb-2">Access key</p>
            <code className="block rounded-lg border border-[#1f1f1f] bg-black px-3 py-2 font-gmono text-sm text-[#a3a3a3]">
              {data ? (data.keyConfigured ? data.keyHint : 'Not set — add MCP_API_KEY in Vercel') : '…'}
            </code>
          </div>
        </div>
        <p className="mt-3 text-xs text-[#6b6b6b] leading-relaxed">
          Clients send the key as <code className="font-gmono text-white">Authorization: Bearer &lt;key&gt;</code>. The key lives in the <code className="font-gmono text-white">MCP_API_KEY</code> Vercel variable; change it there to revoke every client at once.
        </p>
      </Section>

      <Section title="Permissions" description="What a connected AI is allowed to do. Off tools are hidden from the AI and blocked if called anyway." className="mb-6">
        <div className="divide-y divide-[#161616]">
          {(data?.groups || []).map(g => (
            <div key={g.id} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="text-sm text-white">{g.label}</p>
                <p className="text-xs text-[#6b6b6b] leading-relaxed">{g.desc}</p>
              </div>
              <Switch checked={!!data?.config.permissions[g.id]} onChange={v => save({ permissions: { [g.id]: v } })} label={g.label} />
            </div>
          ))}
        </div>
      </Section>

      <Section title="Connected AIs" description="Clients that connected in the last while. Online means active in the last 5 minutes." className="mb-6">
        {!data?.clients.length ? (
          <Empty icon={<ShieldIcon size={20} />} title="Nobody has connected yet" body="Add the server URL and key to an MCP-capable AI and it will show up here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left font-gmono text-[0.6rem] uppercase tracking-wider text-[#6b6b6b]">
                <th className="py-2 pr-4">Client</th><th className="pr-4">Status</th><th className="pr-4">Calls</th><th className="pr-4">Last active</th><th>IP</th>
              </tr></thead>
              <tbody>
                {data.clients.map(c => (
                  <tr key={c.sessionId} className="border-t border-[#161616]">
                    <td className="py-2.5 pr-4 text-white">{c.name}{c.version ? <span className="text-[#6b6b6b]"> v{c.version}</span> : null}</td>
                    <td className="pr-4"><Badge tone={online(c) ? 'good' : 'neutral'}>{online(c) ? 'Online' : 'Idle'}</Badge></td>
                    <td className="pr-4 text-[#a3a3a3]">{c.calls}</td>
                    <td className="pr-4 text-[#a3a3a3]">{ago(c.lastSeen, now)}</td>
                    <td className="font-gmono text-xs text-[#6b6b6b]">{c.ip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section
        title="Live events"
        description="Every connection, tool call, blocked attempt and failed login, newest first."
        actions={<button className={btnDanger} onClick={() => save({ clear: true })}>Clear log</button>}
      >
        {!data?.events.length ? (
          <p className="text-sm text-[#6b6b6b]">No activity yet.</p>
        ) : (
          <ul className="divide-y divide-[#161616]">
            {data.events.map((e, i) => (
              <li key={`${e.t}-${i}`} className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4 py-2.5">
                <span className="w-20 shrink-0 text-xs text-[#6b6b6b]">{ago(e.t, now)}</span>
                <span className="shrink-0"><Badge tone={TONE[e.type] || 'neutral'}>{e.type}</Badge></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-white">
                    <span className="text-[#a3a3a3]">{e.client}</span>{e.tool ? <> · <code className="font-gmono">{e.tool}</code></> : null}{e.ms != null ? <span className="text-[#6b6b6b]"> · {e.ms}ms</span> : null}
                  </p>
                  {e.detail && <p className="mt-0.5 break-all font-gmono text-xs text-[#6b6b6b]">{e.detail}</p>}
                </div>
                <span className="font-gmono text-[0.65rem] text-[#444]">{e.ip}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}
