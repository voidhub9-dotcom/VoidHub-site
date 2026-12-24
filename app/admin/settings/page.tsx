'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import {
  logout,
  getUsername,
  addActivityLog,
} from '@/lib/storage'
import { useToast } from '@/components/Toast'
import ImageUploadInput from '@/components/ImageUploadInput'
import { PageHead, Section, Field, Switch, inputCls, btnDanger } from '@/components/AdminUI'
import {
  LockIcon,
  DownloadIcon,
  UploadIcon,
  TrashIcon,
  LogoutIcon,
  RefreshIcon
} from '@/components/Icons'

function getAdminKeyForPasskey() {
  if (typeof window === 'undefined') return ''
  return localStorage.getItem('voidhub_password') || ''
}

function PasskeySection() {
  const [status, setStatus] = useState<'loading' | 'none' | 'registered'>('loading')
  const [working, setWorking] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (typeof window === 'undefined' || !window.PublicKeyCredential) { setStatus('none'); return }
    fetch('/api/admin/passkey/options?mode=authenticate')
      .then(r => r.json())
      .then(d => setStatus(d.allowCredentials?.length ? 'registered' : 'none'))
      .catch(() => setStatus('none'))
  }, [])

  const register = async () => {
    setWorking(true); setMsg('')
    try {
      const adminKey = getAdminKeyForPasskey()
      const optsRes = await fetch('/api/admin/passkey/options?mode=register', {
        headers: { 'x-admin-key': adminKey },
      })
      if (!optsRes.ok) { setMsg('Unauthorized — log in first'); setWorking(false); return }
      const opts = await optsRes.json()
      const cred = await navigator.credentials.create({
        publicKey: {
          ...opts,
          challenge: Uint8Array.from(atob(opts.challenge.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)),
          user: { ...opts.user, id: new TextEncoder().encode(opts.user.id) },
          excludeCredentials: (opts.excludeCredentials || []).map((c: any) => ({
            ...c,
            id: Uint8Array.from(atob(c.id.replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0)),
          })),
        },
      }) as PublicKeyCredential | null
      if (!cred) { setMsg('Passkey creation cancelled'); setWorking(false); return }
      const resp = cred.response as AuthenticatorAttestationResponse
      const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
      const regRes = await fetch('/api/admin/passkey/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
        body: JSON.stringify({
          id: cred.id, rawId: b64url(cred.rawId),
          response: {
            attestationObject: b64url(resp.attestationObject),
            clientDataJSON: b64url(resp.clientDataJSON),
          }, type: cred.type,
        }),
      })
      const result = await regRes.json()
      if (result.ok) { setStatus('registered'); setMsg('Passkey registered! You can now sign in with your device.') }
      else setMsg(result.error || 'Registration failed')
    } catch (e: any) {
      setMsg(e?.message || 'Error registering passkey')
    }
    setWorking(false)
  }

  if (status === 'loading') return <p className="mt-5 text-sm text-[#999]" role="status">Checking passkey support…</p>
  if (!window.PublicKeyCredential) return (
    <div className="mt-5 p-4 rounded-xl border border-[#303030] bg-black">
      <p className="text-sm font-medium text-white">Passkey sign-in</p>
      <p className="mt-2 text-sm text-[#999]">Passkeys are unavailable in this browser. Open the admin in a browser with passkey support to register a device.</p>
    </div>
  )

  return (
    <div className="mt-5 p-4 rounded-xl border border-[#1f1f1f] bg-black space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-white font-medium">Passkey sign-in</p>
          <p className="text-xs text-[#6b6b6b] mt-0.5">
            {status === 'registered' ? 'A passkey is registered for this account.' : 'No passkey yet. Register one to sign in without a password.'}
          </p>
        </div>
        <span className={`w-2 h-2 rounded-full ${status === 'registered' ? 'bg-success' : 'bg-[#444]'}`} />
      </div>
      {msg && <p className={`text-xs ${msg.includes('registered') || msg.includes('sign in') ? 'text-success' : 'text-danger'}`}>{msg}</p>}
      <button onClick={register} disabled={working} className="btn-outline h-9 px-4 text-xs disabled:opacity-50">
        {working
          ? <span className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />
          : status === 'registered' ? 'Re-register passkey' : 'Register passkey'}
      </button>
    </div>
  )
}

function getAdminKey() {
  if (typeof window === 'undefined') return 'voidhub123'
  return localStorage.getItem('voidhub_password') || 'voidhub123'
}

async function apiSettings(method: string, body?: object) {
  const res = await fetch('/api/admin/settings', {
    method,
    headers: { 'Content-Type': 'application/json', 'x-admin-key': getAdminKey() },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  if (!res.ok) {
    const d = await res.json().catch(() => ({}))
    throw new Error(d.error || `HTTP ${res.status}`)
  }
  return res.json()
}

async function apiGames(method: string, body?: object) {
  const res = await fetch('/api/admin/games', {
    method,
    headers: { 'Content-Type': 'application/json', 'x-admin-key': getAdminKey() },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  if (!res.ok) {
    const d = await res.json().catch(() => ({}))
    throw new Error(d.error || `HTTP ${res.status}`)
  }
  return res.json()
}

export default function SettingsPage() {
  const router = useRouter()
  const { showToast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [discord, setDiscord] = useState('')
  const [tagline, setTaglineValue] = useState('')
  const [maintenance, setMaintenance] = useState(false)
  const [loading, setLoading] = useState(true)
  const [links, setLinks] = useState({
    youtube: '',
    tiktok: '',
    telegram: '',
    siteName: 'VoidHub',
    logoUrl: '',
    defaultScriptLink: '',
  })
  const [config, setConfig] = useState({
    discordClientId: '',
    discordClientSecret: '',
    discordBotToken: '',
    discordGuildId: '',
    discordVerifiedRoleId: '',
  })

  const [configSaved, setConfigSaved] = useState(false)
  const [savingConfig, setSavingConfig] = useState(false)
  const [origin, setOrigin] = useState('')
  useEffect(() => { setOrigin(window.location.origin) }, [])
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [username, setUsername] = useState('')
  const [sessionStart] = useState(() => new Date().toLocaleString())
  const [saved, setSaved] = useState('')
  const [saving, setSaving] = useState(false)

  const loadSettings = async () => {
    setLoading(true)
    try {
      const data = await apiSettings('GET')
      setDiscord(data.discord)
      setTaglineValue(data.tagline)
      setMaintenance(data.maintenance)
      const nextLinks = { ...links, ...(data.links || {}) }
      setLinks(nextLinks)
      if (data.config) setConfig(c => ({ ...c, ...data.config }))
      setSaved(JSON.stringify({ discord: data.discord, tagline: data.tagline, links: nextLinks }))
      setUsername(getUsername() || 'voidhub')
    } catch (e: any) {
      showToast(e.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSettings()
  }, [])

  const handleSaveSettings = async () => {
    setSaving(true)
    try {
      await apiSettings('POST', { discord, tagline, links })
      setSaved(JSON.stringify({ discord, tagline, links }))
      addActivityLog('settings', 'Updated site settings')
      showToast('Settings saved', 'success')
    } catch (e: any) {
      showToast(e.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveConfig = async () => {
    setSavingConfig(true)
    try {
      await apiSettings('POST', { config })
      setConfigSaved(true)
      setTimeout(() => setConfigSaved(false), 3000)
      addActivityLog('settings', 'Updated Discord config')
      showToast('Config saved', 'success')
    } catch (e: any) {
      showToast(e.message, 'error')
    } finally {
      setSavingConfig(false)
    }
  }

  const setConfigField = (k: keyof typeof config) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setConfig(c => ({ ...c, [k]: e.target.value }))
  const dirty = !loading && saved !== '' && saved !== JSON.stringify({ discord, tagline, links })

  const handleToggleMaintenance = async () => {
    const next = !maintenance
    try {
      await apiSettings('POST', { maintenance: next })
      setMaintenance(next)
      showToast(next ? 'Maintenance mode enabled' : 'Maintenance mode disabled', 'info')
    } catch (e: any) {
      showToast(e.message, 'error')
    }
  }

  const handleExport = async () => {
    try {
      const games = await (await fetch('/api/admin/games', { headers: { 'x-admin-key': getAdminKey() } })).json()
      const data = {
        games,
        discord,
        tagline,
        exportedAt: new Date().toISOString(),
      }
      const json = JSON.stringify(data, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `voidhub-backup-${Date.now()}.json`
      a.click()
      URL.revokeObjectURL(url)
      showToast('Data exported', 'success')
    } catch (e: any) {
      showToast('Export failed: ' + e.message, 'error')
    }
  }

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async (ev) => {
      try {
        const text = ev.target?.result as string
        const data = JSON.parse(text)
        
        if (data.discord || data.tagline) {
          await apiSettings('POST', { discord: data.discord, tagline: data.tagline })
        }
        
        if (data.games && Array.isArray(data.games)) {
          for (const g of data.games) {
            const { id, createdAt, updatedAt, ...game } = g
            await apiGames('POST', game)
          }
          showToast(`Settings imported and ${data.games.length} game(s) added`, 'success')
        } else {
          showToast('Settings imported', 'success')
        }
        loadSettings()
      } catch (e: any) {
        showToast('Import failed: ' + e.message, 'error')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const handleClearGames = async () => {
    if (deleteConfirm !== 'DELETE') return
    try {
      await apiGames('DELETE', { all: true })
      addActivityLog('delete', 'Cleared all games')
      setDeleteConfirm('')
      showToast('All games cleared from database', 'info')
    } catch (e: any) {
      showToast('Clear failed: ' + e.message, 'error')
    }
  }

  const handleLogout = () => {
    logout()
    router.push('/admin')
  }

  const nav = [
    { id: 'general', label: 'General' },
    { id: 'branding', label: 'Links & branding' },
    { id: 'config', label: 'Discord config' },
    { id: 'data', label: 'Data' },
    { id: 'account', label: 'Account' },
  ]
  const setLink = (k: keyof typeof links) => (e: React.ChangeEvent<HTMLInputElement>) => setLinks({ ...links, [k]: e.target.value })

  return (
    <div className="max-w-5xl mx-auto pb-24">
      <PageHead
        eyebrow="Manage"
        title="Settings"
        subtitle="Manage branding, maintenance, integrations and your account."
        actions={
          <button onClick={loadSettings} disabled={loading} className="btn-outline h-10 px-4 text-sm">
            <RefreshIcon size={14} className={loading ? 'animate-spin' : ''} /> Reload
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-6 lg:gap-10 items-start">
        <nav aria-label="Settings sections" className="settings-links lg:sticky lg:top-24 flex flex-wrap lg:flex-col gap-2">
          {nav.map(n => (
            <a key={n.id} href={`#${n.id}`} className="shrink-0 min-h-11 px-4 rounded-full lg:rounded-xl flex items-center text-sm text-[#8a8a8a] hover:text-white hover:bg-white/[0.04] border border-[#1f1f1f] lg:border-0">
              {n.label}
            </a>
          ))}
        </nav>

        <div className="flex flex-col gap-6 min-w-0">
          <div id="general" className="scroll-mt-36 lg:scroll-mt-24">
            <Section title="General" description="The basics shown across the public site.">
              <div className="flex flex-col gap-5">
                <Field label="Discord invite" htmlFor="st-discord" hint="Used by every Discord button and the member widget.">
                  <input id="st-discord" value={discord} onChange={e => setDiscord(e.target.value)} className={inputCls} placeholder="https://discord.gg/…" />
                </Field>
                <Field label="Tagline" htmlFor="st-tagline">
                  <input id="st-tagline" value={tagline} onChange={e => setTaglineValue(e.target.value)} className={inputCls} />
                </Field>
                <div className="flex items-center justify-between gap-4 rounded-xl border border-[#1f1f1f] bg-black px-4 py-3.5">
                  <div>
                    <p className="text-sm text-white">Maintenance mode</p>
                    <p className="text-xs text-[#999]">Shows a maintenance screen to every visitor. Saves instantly.</p>
                  </div>
                  <Switch checked={maintenance} onChange={handleToggleMaintenance} label="Maintenance mode" />
                </div>
              </div>
            </Section>
          </div>

          <div id="branding" className="scroll-mt-36 lg:scroll-mt-24">
            <Section title="Links & branding" description="Leave a link empty to hide its button.">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Field label="Site name" htmlFor="lb-sitename">
                  <input id="lb-sitename" value={links.siteName} onChange={setLink('siteName')} placeholder="VoidHub" className={inputCls} />
                </Field>
                <Field label="Logo" htmlFor="lb-logo" hint="Optional. Replaces the chrome V in the nav and footer.">
                  <ImageUploadInput id="lb-logo" value={links.logoUrl} onChange={url => setLinks({ ...links, logoUrl: url })} placeholder="https://… or upload" />
                </Field>
                <Field label="YouTube" htmlFor="lb-youtube">
                  <input id="lb-youtube" type="url" value={links.youtube} onChange={setLink('youtube')} placeholder="https://youtube.com/@…" className={inputCls} />
                </Field>
                <Field label="TikTok" htmlFor="lb-tiktok">
                  <input id="lb-tiktok" type="url" value={links.tiktok} onChange={setLink('tiktok')} placeholder="https://tiktok.com/@…" className={inputCls} />
                </Field>
                <Field label="Telegram" htmlFor="lb-telegram">
                  <input id="lb-telegram" type="url" value={links.telegram} onChange={setLink('telegram')} placeholder="https://t.me/…" className={inputCls} />
                </Field>
                <Field label="Default script link" htmlFor="lb-script" hint="Pre-fills the extra link when you add a game.">
                  <input id="lb-script" type="url" value={links.defaultScriptLink} onChange={setLink('defaultScriptLink')} placeholder="https://…" className={inputCls} />
                </Field>
              </div>
            </Section>
          </div>

          <div id="config" className="scroll-mt-36 lg:scroll-mt-24">
            <Section title="Discord config" description="Stored in Cloudflare R2 — no redeployment needed when you change servers. Sensitive fields are masked after saving.">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Field label="Client ID" htmlFor="cfg-clientid">
                  <input
                    id="cfg-clientid"
                    value={config.discordClientId}
                    onChange={setConfigField('discordClientId')}
                    placeholder="Saved in env or enter here"
                    className={inputCls}
                    autoComplete="off"
                  />
                </Field>
                <Field label="Client Secret" htmlFor="cfg-clientsecret">
                  <input
                    id="cfg-clientsecret"
                    type="password"
                    value={config.discordClientSecret}
                    onChange={setConfigField('discordClientSecret')}
                    placeholder="Saved in env or enter here"
                    className={inputCls}
                    autoComplete="new-password"
                  />
                </Field>
                <Field label="Bot Token" htmlFor="cfg-bottoken">
                  <input
                    id="cfg-bottoken"
                    type="password"
                    value={config.discordBotToken}
                    onChange={setConfigField('discordBotToken')}
                    placeholder="Saved in env or enter here"
                    className={inputCls}
                    autoComplete="new-password"
                  />
                </Field>
                <Field label="Guild ID" htmlFor="cfg-guildid">
                  <input
                    id="cfg-guildid"
                    value={config.discordGuildId}
                    onChange={setConfigField('discordGuildId')}
                    placeholder="Your Discord server ID"
                    className={inputCls}
                    autoComplete="off"
                  />
                </Field>
                <Field label="Verified Role ID" htmlFor="cfg-roleid" hint="Optional. Auto-assigned when someone verifies.">
                  <input
                    id="cfg-roleid"
                    value={config.discordVerifiedRoleId}
                    onChange={setConfigField('discordVerifiedRoleId')}
                    placeholder="Role ID or leave blank"
                    className={inputCls}
                    autoComplete="off"
                  />
                </Field>
              </div>
              <div className="mt-5 flex items-center gap-3">
                <button
                  onClick={handleSaveConfig}
                  disabled={savingConfig}
                  className="btn-white h-10 px-5 text-sm"
                >
                  {savingConfig
                    ? <RefreshIcon size={14} className="animate-spin" />
                    : null}
                  {savingConfig ? 'Saving…' : 'Save config'}
                </button>
                {configSaved && <span className="text-xs text-success">Saved.</span>}
              </div>
              <p className="mt-4 text-xs text-[#999] leading-relaxed">
                Leave a field blank to fall back to the matching Vercel env var.
                Clearing a field (erasing it and saving) removes the R2 override — env var wins again.
              </p>

              {/* Generated URLs */}
              {origin && (
                <div className="mt-5 rounded-xl border border-[#26262c] bg-black p-4 space-y-4">
                  <p className="font-gmono text-[0.62rem] uppercase tracking-[0.18em] text-[#999]">Generated URLs</p>

                  {/* Redirect URI — always shown */}
                  <div>
                    <p className="font-gmono text-[0.62rem] uppercase tracking-wider text-[#8a8a8a] mb-1.5">Redirect URI — add this in Discord Developer Portal</p>
                    <div className="flex items-center gap-2">
                      <code data-selectable className="flex-1 min-w-0 text-xs text-[#d4d4d4] bg-white/[0.03] border border-[#26262c] rounded-lg px-3 py-2 font-gmono break-all select-text">
                        {origin}/api/discord/callback
                      </code>
                      <button
                        type="button"
                        data-compact
                        onClick={() => navigator.clipboard.writeText(`${origin}/api/discord/callback`).then(() => showToast('Redirect URI copied', 'success')).catch(() => showToast('Could not copy', 'error'))}
                        className="btn-outline shrink-0 h-9 px-3 text-xs"
                      >
                        Copy
                      </button>
                    </div>
                  </div>

                  {/* Verify page + Bot invite */}
                  <div>
                    <p className="font-gmono text-[0.62rem] uppercase tracking-wider text-[#8a8a8a] mb-1.5">Verify page — share this link with your members</p>
                    <div className="flex items-center gap-2">
                      <code data-selectable className="flex-1 min-w-0 text-xs text-[#d4d4d4] bg-white/[0.03] border border-[#26262c] rounded-lg px-3 py-2 font-gmono break-all select-text">
                        {origin}/-verify
                      </code>
                      <button
                        type="button"
                        data-compact
                        onClick={() => navigator.clipboard.writeText(`${origin}/-verify`).then(() => showToast('Verify link copied', 'success')).catch(() => showToast('Could not copy', 'error'))}
                        className="btn-outline shrink-0 h-9 px-3 text-xs"
                      >
                        Copy
                      </button>
                    </div>
                    <p className="mt-1.5 text-[0.72rem] text-[#8a8a8a]">Members click Verify on that page — do not share the raw Discord OAuth URL directly.</p>
                  </div>

                  {config.discordClientId && config.discordClientId !== '••••••••' && (
                    <div>
                      <p className="font-gmono text-[0.62rem] uppercase tracking-wider text-[#8a8a8a] mb-1.5">Bot invite URL — add bot to your server first</p>
                      <div className="flex items-center gap-2">
                        <code data-selectable className="flex-1 min-w-0 text-xs text-[#d4d4d4] bg-white/[0.03] border border-[#26262c] rounded-lg px-3 py-2 font-gmono break-all select-text">
                          {`https://discord.com/oauth2/authorize?client_id=${config.discordClientId}&permissions=8&scope=bot%20applications.commands`}
                        </code>
                        <button
                          type="button"
                          data-compact
                          onClick={() => navigator.clipboard.writeText(`https://discord.com/oauth2/authorize?client_id=${config.discordClientId}&permissions=8&scope=bot%20applications.commands`).then(() => showToast('Bot invite URL copied', 'success')).catch(() => showToast('Could not copy', 'error'))}
                          className="btn-outline shrink-0 h-9 px-3 text-xs"
                        >
                          Copy
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Section>
          </div>

          <div id="data" className="scroll-mt-36 lg:scroll-mt-24">
            <Section title="Data" description="Back up or restore the games list and basic settings as a JSON file.">
              <div className="flex flex-wrap gap-2">
                <button onClick={handleExport} className="btn-outline h-11 px-5 text-sm"><DownloadIcon size={15} /> Export backup</button>
                <button onClick={() => fileInputRef.current?.click()} className="btn-outline h-11 px-5 text-sm"><UploadIcon size={15} /> Import backup</button>
                <input ref={fileInputRef} type="file" accept="application/json" onChange={handleImport} className="hidden" />
              </div>
              <div className="mt-6 rounded-xl border border-danger/25 bg-danger/[0.03] p-4">
                <p className="text-sm text-white">Delete every game</p>
                <p className="mt-0.5 text-xs text-[#a3a3a3]">Can&apos;t be undone. Export a backup first. Type <code className="font-gmono text-danger">DELETE</code> to confirm.</p>
                <div className="mt-3 flex flex-col sm:flex-row gap-2">
                  <input value={deleteConfirm} onChange={e => setDeleteConfirm(e.target.value)} placeholder="DELETE" className={`${inputCls} sm:max-w-[200px] font-gmono`} />
                  <button onClick={handleClearGames} disabled={deleteConfirm !== 'DELETE'} className={btnDanger + ' !h-11'}><TrashIcon size={14} /> Delete all games</button>
                </div>
              </div>
            </Section>
          </div>

          <div id="account" className="scroll-mt-36 lg:scroll-mt-24">
            <Section title="Account">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <span className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center font-semibold uppercase shrink-0">{(username || 'v').slice(0, 1)}</span>
                <div className="flex-1 min-w-0 text-sm">
                  <p className="text-white">{username}</p>
                  <p className="text-xs text-[#6b6b6b]">Session started {sessionStart}</p>
                </div>
                <button onClick={handleLogout} className="btn-outline h-10 px-4 text-sm"><LogoutIcon size={14} /> Log out</button>
              </div>
              <div className="mt-5 flex items-start gap-3 rounded-xl border border-[#1f1f1f] bg-black p-4">
                <LockIcon size={16} className="text-white mt-0.5 shrink-0" />
                <p className="text-xs text-[#8a8a8a] leading-relaxed">
                  The admin password is the <code className="font-gmono text-white">ADMIN_PASSWORD</code> environment variable. To change it:
                  Vercel → project → Settings → Environment Variables → edit it → redeploy, then log in again.
                </p>
              </div>
              <PasskeySection />
            </Section>
          </div>
        </div>
      </div>

      {/* Unsaved changes bar */}
      <div className={`fixed bottom-4 left-4 right-4 lg:left-[calc(240px+2.5rem)] z-40 transition-all duration-300 ${dirty ? 'translate-y-0 opacity-100' : 'translate-y-24 opacity-0 pointer-events-none'}`}>
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3 rounded-2xl border border-[#2a2a2a] bg-[#0b0b0b]/95 backdrop-blur-xl px-4 py-3 shadow-[0_20px_60px_rgba(0,0,0,0.8)]">
          <p className="text-sm text-white">You have unsaved changes</p>
          <div className="flex gap-2">
            <button onClick={loadSettings} className="h-10 px-4 rounded-full text-sm text-[#8a8a8a] hover:text-white">Discard</button>
            <button onClick={handleSaveSettings} disabled={saving} className="btn-white h-10 px-5 text-sm">
              {saving ? <RefreshIcon size={14} className="animate-spin" /> : null} Save changes
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
