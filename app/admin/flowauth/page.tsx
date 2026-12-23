'use client'

import { useCallback, useEffect, useState } from 'react'
import { useToast } from '@/components/Toast'
import {
  PageHead,
  StatStrip,
  Section,
  Badge,
  Field,
  Switch,
  Empty,
  inputCls,
} from '@/components/AdminUI'
import { CopyIcon, CheckIcon, RefreshIcon, ShieldIcon } from '@/components/Icons'

function adminKey() {
  if (typeof window === 'undefined') return ''
  return localStorage.getItem('voidhub_password') || ''
}

interface FlowAuthKey {
  id: number
  status: string
  effective_status: string
  tier: string
  note: string | null
  hwid_bound: boolean
  devices_linked: number
  max_devices: number
  duration: { state: string; remaining_ms: number | null; is_lifetime: boolean }
  created_at: number
}

interface Metrics {
  total: number
  active: number
  linked: number
  paused: number
  expired: number
  new24h: number
}

interface Data {
  config: {
    enabled: boolean
    projectId: number
    projectName: string
    loaderUrl: string
    hasToken: boolean
  }
  project: { id: number; name: string; keyless_enabled?: boolean; version?: number } | null
  metrics: Metrics | null
  keys: FlowAuthKey[]
  error: string | null
}

function timeAgo(ms: number) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000))
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}

function remaining(k: FlowAuthKey) {
  if (k.duration?.is_lifetime) return 'Lifetime'
  const ms = k.duration?.remaining_ms
  if (ms == null) return '—'
  if (ms <= 0) return 'Expired'
  const h = Math.floor(ms / 3_600_000)
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`
  const m = Math.floor((ms % 3_600_000) / 60_000)
  return `${h}h ${m}m`
}

function statusTone(status: string): 'good' | 'bad' | 'warn' | 'neutral' {
  if (status === 'active') return 'good'
  if (status === 'expired' || status === 'revoked' || status === 'blacklisted') return 'bad'
  if (status === 'paused' || status === 'pending') return 'warn'
  return 'neutral'
}

export default function FlowAuthAdminPage() {
  const { showToast } = useToast()
  const [data, setData] = useState<Data | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [token, setToken] = useState('')
  const [enabled, setEnabled] = useState(false)
  const [projectId, setProjectId] = useState('6351')
  const [projectName, setProjectName] = useState('Aqua Hub')
  const [loaderUrl, setLoaderUrl] = useState('')
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/flowauth', {
        headers: { 'x-admin-key': adminKey() },
        cache: 'no-store',
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const d: Data = await res.json()
      setData(d)
      setEnabled(d.config.enabled)
      setProjectId(String(d.config.projectId))
      setProjectName(d.config.projectName)
      setLoaderUrl(d.config.loaderUrl)
    } catch (e: any) {
      showToast(e?.message || 'Failed to load FlowAuth settings', 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    load()
  }, [load])

  const save = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/admin/flowauth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey() },
        body: JSON.stringify({
          enabled,
          projectId: Number(projectId),
          projectName,
          loaderUrl,
          apiToken: token,
        }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(d.error || `HTTP ${res.status}`)
      setToken('')
      showToast('FlowAuth settings saved', 'success')
      await load()
    } catch (e: any) {
      showToast(e?.message || 'Could not save', 'error')
    } finally {
      setSaving(false)
    }
  }

  const copyLoader = async () => {
    const code = `loadstring(game:HttpGet("${loaderUrl}"))()`
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      showToast('Loader line copied', 'success')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      showToast('Copy failed — select the text manually', 'error')
    }
  }

  const cfg = data?.config
  const metrics = data?.metrics
  const connected = Boolean(cfg?.hasToken && data?.project)

  return (
    <div className="max-w-6xl mx-auto">
      <PageHead
        eyebrow="Integrations"
        title="FlowAuth"
        subtitle="Aqua Hub is wired into this site through FlowAuth. Keys, devices and loader delivery all run through your FlowAuth project."
        actions={
          <button onClick={load} className="btn-outline h-10 px-4 text-sm">
            <RefreshIcon size={14} /> Refresh
          </button>
        }
      />

      {loading ? (
        <div className="py-24 flex justify-center">
          <div className="w-8 h-8 border-2 border-white/15 border-t-white rounded-full animate-spin" />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <StatStrip
            items={[
              { label: 'Total keys', value: metrics?.total ?? '—', sub: 'Aqua Hub' },
              { label: 'Active', value: metrics?.active ?? '—', sub: 'currently authorized' },
              { label: 'Devices linked', value: metrics?.linked ?? '—', sub: 'HWID bound' },
              { label: 'New (24h)', value: metrics?.new24h ?? '—', sub: 'issued today' },
            ]}
          />

          {data?.error && (
            <div className="rounded-2xl border border-warning/30 bg-warning/[0.06] px-5 py-4 text-sm text-warning">
              {data.error}
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <Section
              title="Connection"
              badge={
                <Badge tone={connected ? 'good' : 'warn'}>
                  {connected ? 'Connected' : cfg?.hasToken ? 'Token saved' : 'Not connected'}
                </Badge>
              }
              description="Paste an account API token from FlowAuth → Dashboard → API. It is stored server-side and never shown again here."
            >
              <div className="flex flex-col gap-4">
                <Field label="FlowAuth API token" hint={cfg?.hasToken ? 'A token is already saved. Enter a new one to replace it.' : undefined}>
                  <input
                    type="password"
                    value={token}
                    onChange={e => setToken(e.target.value)}
                    placeholder={cfg?.hasToken ? '••••••••••••••••' : 'flowauth_...'}
                    className={inputCls}
                    autoComplete="off"
                  />
                </Field>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm text-white">Integration enabled</p>
                    <p className="text-xs text-[#6b6b6b]">Master switch for FlowAuth-powered surfaces.</p>
                  </div>
                  <Switch checked={enabled} onChange={setEnabled} />
                </div>
                <button onClick={save} disabled={saving} className="btn-white h-10 px-5 text-sm self-start disabled:opacity-50">
                  {saving ? 'Saving…' : 'Save settings'}
                </button>
              </div>
            </Section>

            <Section
              title="Aqua Hub project"
              badge={<Badge tone={data?.project ? 'good' : 'neutral'}>{data?.project ? `#${data.project.id}` : 'No data'}</Badge>}
              description="The project the site issues keys from and serves scripts for."
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Project ID">
                  <input value={projectId} onChange={e => setProjectId(e.target.value)} className={inputCls} inputMode="numeric" />
                </Field>
                <Field label="Project name">
                  <input value={projectName} onChange={e => setProjectName(e.target.value)} className={inputCls} />
                </Field>
              </div>
              <div className="mt-4 flex flex-col gap-2">
                <Field label="Loader URL" hint="Served to executors through FlowAuth.">
                  <input value={loaderUrl} onChange={e => setLoaderUrl(e.target.value)} className={inputCls} />
                </Field>
                <button onClick={copyLoader} className="btn-outline h-9 px-4 text-sm self-start" disabled={!loaderUrl}>
                  {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                  {copied ? 'Copied' : 'Copy loader line'}
                </button>
              </div>
              {data?.project && (
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-[0.65rem] uppercase tracking-[0.16em] text-[#6b6b6b]">Keyless</dt>
                    <dd className="text-white">{data.project.keyless_enabled ? 'On' : 'Off'}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.65rem] uppercase tracking-[0.16em] text-[#6b6b6b]">Version</dt>
                    <dd className="text-white">{data.project.version ?? '—'}</dd>
                  </div>
                </dl>
              )}
            </Section>
          </div>

          <Section
            title="Recent keys"
            badge={<Badge>{data?.keys.length ?? 0} shown</Badge>}
            description="Latest keys created for Aqua Hub, read live from FlowAuth."
          >
            {!data?.keys.length ? (
              <Empty
                icon={<ShieldIcon size={20} />}
                title={cfg?.hasToken ? 'No keys returned' : 'Connect FlowAuth to see keys'}
                body={cfg?.hasToken ? 'This project has no keys yet, or the token cannot read them.' : 'Save an API token above and refresh.'}
              />
            ) : (
              <div className="overflow-x-auto -mx-1">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="text-left font-gmono text-[0.6rem] uppercase tracking-[0.16em] text-[#6b6b6b]">
                      <th className="py-2 px-2 font-normal">Key</th>
                      <th className="py-2 px-2 font-normal">Status</th>
                      <th className="py-2 px-2 font-normal">Tier</th>
                      <th className="py-2 px-2 font-normal">Remaining</th>
                      <th className="py-2 px-2 font-normal">Devices</th>
                      <th className="py-2 px-2 font-normal">Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.keys.map(k => (
                      <tr key={k.id} className="border-t border-[#171717]">
                        <td className="py-2.5 px-2 font-gmono text-[#a3a3a3]">#{k.id}</td>
                        <td className="py-2.5 px-2">
                          <Badge tone={statusTone(k.effective_status || k.status)}>{k.effective_status || k.status}</Badge>
                        </td>
                        <td className="py-2.5 px-2 text-[#a3a3a3] capitalize">{k.tier}</td>
                        <td className="py-2.5 px-2 text-white tabular-nums">{remaining(k)}</td>
                        <td className="py-2.5 px-2 text-[#a3a3a3] tabular-nums">{k.devices_linked}/{k.max_devices}</td>
                        <td className="py-2.5 px-2 text-[#6b6b6b]">{timeAgo(k.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>
        </div>
      )}
    </div>
  )
}
