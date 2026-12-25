'use client'

import { useState, useEffect, useCallback } from 'react'
import { KeyIcon, PlusIcon, TrashIcon, CheckIcon, EditIcon, RefreshIcon, ExternalIcon } from '@/components/Icons'
import Modal from '@/components/Modal'
import { PageHead, StatStrip, Section, Badge, Field, Switch, Empty, inputCls, textareaCls, btnDanger } from '@/components/AdminUI'
import { useToast } from '@/components/Toast'
import ImageUploadInput from '@/components/ImageUploadInput'

interface KeyProvider {
  id: string
  name: string
  url: string
  description: string
  badge: string
  iconUrl: string
  keyDuration: string
  checkpoints: string
  buttonText: string
  enabled: boolean
}

interface KeyPageConfig {
  enabled: boolean
  title: string
  subtitle: string
  requireDiscord: boolean
  discordGateText: string
  instructions: string
  bannerImageUrl: string
  footerNote: string
  discordUrlOverride: string
  providers: KeyProvider[]
}


async function apiKeyPage(method: 'GET' | 'POST', body?: Partial<KeyPageConfig>) {
  const res = await fetch('/api/admin/keypage', {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  if (!res.ok) {
    const d = await res.json().catch(() => ({}))
    throw new Error(d.error || `HTTP ${res.status}`)
  }
  return res.json()
}

const EMPTY_PROVIDER: KeyProvider = {
  id: '',
  name: '',
  url: '',
  description: '',
  badge: '',
  iconUrl: '',
  keyDuration: '',
  checkpoints: '',
  buttonText: '',
  enabled: true,
}

export default function AdminKeysPage() {
  const { showToast } = useToast()

  const [config, setConfig] = useState<KeyPageConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [editIndex, setEditIndex] = useState<number | null>(null)
  const [form, setForm] = useState<KeyProvider>(EMPTY_PROVIDER)
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    apiKeyPage('GET')
      .then(data => setConfig(data))
      .catch(() => showToast('Failed to load key page settings', 'error'))
      .finally(() => setLoading(false))
  }, [showToast])

  useEffect(() => { load() }, [load])

  const persist = async (next: KeyPageConfig, successMsg: string) => {
    setSaving(true)
    const prev = config
    setConfig(next)
    try {
      await apiKeyPage('POST', next)
      showToast(successMsg, 'success')
    } catch (e) {
      setConfig(prev)
      showToast(e instanceof Error ? e.message : 'Save failed', 'error')
    } finally {
      setSaving(false)
    }
  }

  const updateField = <K extends keyof KeyPageConfig>(key: K, value: KeyPageConfig[K]) => {
    if (!config) return
    setConfig({ ...config, [key]: value })
  }

  const openAdd = () => {
    setEditIndex(null)
    setForm({ ...EMPTY_PROVIDER, id: `prov-${Date.now()}` })
    setModalOpen(true)
  }

  const openEdit = (index: number) => {
    if (!config) return
    setEditIndex(index)
    setForm({ ...config.providers[index] })
    setModalOpen(true)
  }

  const submitProvider = () => {
    if (!config) return
    const name = form.name.trim()
    const url = form.url.trim()
    if (!name) { showToast('Option name is required', 'error'); return }
    if (!url) { showToast('Link URL is required', 'error'); return }

    const entry: KeyProvider = {
      ...form,
      name,
      url,
      description: form.description.trim(),
      badge: form.badge.trim(),
      iconUrl: form.iconUrl.trim(),
    }
    const providers = [...config.providers]
    if (editIndex === null) providers.push(entry)
    else providers[editIndex] = entry

    setModalOpen(false)
    persist({ ...config, providers }, editIndex === null ? `Added ${name}` : `Updated ${name}`)
  }

  const toggleProvider = (index: number) => {
    if (!config) return
    const providers = config.providers.map((p, i) =>
      i === index ? { ...p, enabled: !p.enabled } : p,
    )
    persist(
      { ...config, providers },
      providers[index].enabled ? `Enabled ${providers[index].name}` : `Disabled ${providers[index].name}`,
    )
  }

  const confirmDelete = () => {
    if (!config || deleteIndex === null) return
    const name = config.providers[deleteIndex].name
    const providers = config.providers.filter((_, i) => i !== deleteIndex)
    setDeleteIndex(null)
    persist({ ...config, providers }, `Deleted ${name}`)
  }

  const moveProvider = (index: number, dir: -1 | 1) => {
    if (!config) return
    const target = index + dir
    if (target < 0 || target >= config.providers.length) return
    const providers = [...config.providers]
    ;[providers[index], providers[target]] = [providers[target], providers[index]]
    persist({ ...config, providers }, 'Order updated')
  }

  if (loading || !config) {
    return (
      <div className="max-w-5xl mx-auto py-24 flex justify-center">
        <div className="w-8 h-8 border-2 border-white/15 border-t-white rounded-full animate-spin" />
        <span className="sr-only">Loading</span>
      </div>
    )
  }

  const activeProviders = config.providers.filter(p => p.enabled).length

  return (
    <div className="max-w-5xl mx-auto">
      <PageHead
        eyebrow="Content"
        title="Key page"
        subtitle={<>Control the public <code className="font-gmono text-white">/getkey</code> page — copy, Discord gate, and provider links.</>}
        actions={
          <>
            <a href="/getkey" target="_blank" rel="noopener noreferrer" className="btn-outline h-10 px-4 text-sm">
              <ExternalIcon size={14} /> View page
            </a>
            <button onClick={openAdd} className="btn-white h-10 px-5 text-sm">
              <PlusIcon size={14} /> Add option
            </button>
          </>
        }
      />

      <StatStrip items={[
        { label: 'Status', value: config.enabled ? 'Live' : 'Hidden', sub: 'public /getkey page', dot: config.enabled ? 'bg-success' : 'bg-[#555]' },
        { label: 'Options', value: config.providers.length, sub: 'total providers' },
        { label: 'Active', value: activeProviders, sub: 'visible to visitors', dot: 'bg-success' },
        { label: 'Discord gate', value: config.requireDiscord ? 'On' : 'Off', sub: 'join before keys', dot: config.requireDiscord ? 'bg-white' : 'bg-[#555]' },
      ]} />

      {/* Master visibility toggle */}
      <Section
        title="Public visibility"
        badge={<Badge tone={config.enabled ? 'good' : 'neutral'}>{config.enabled ? 'Live' : 'Hidden'}</Badge>}
        description={
          config.enabled
            ? 'Visitors can open /getkey and pick from your active key options.'
            : 'The /getkey page currently shows an offline notice.'
        }
        actions={
          <Switch
            checked={config.enabled}
            disabled={saving}
            label="Key page live"
            onChange={v => persist({ ...config, enabled: v }, v ? 'Key page is now live' : 'Key page hidden')}
          />
        }
        className="mb-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#26262c] bg-black px-4 py-3.5">
          <div className="min-w-0">
            <p className="text-sm text-white">Discord gate</p>
            <p className="text-xs text-[#999] mt-0.5">Require visitors to join your Discord before showing key options.</p>
          </div>
          <Switch
            checked={config.requireDiscord}
            onChange={v => updateField('requireDiscord', v)}
            label="Require Discord join"
          />
        </div>
        {config.requireDiscord && (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Gate text" htmlFor="kp-gate">
              <input
                id="kp-gate"
                type="text"
                value={config.discordGateText}
                onChange={e => updateField('discordGateText', e.target.value)}
                placeholder="You need to join our Discord server before you can access the key system."
                className={inputCls}
              />
            </Field>
            <Field label="Discord link override" htmlFor="kp-discord" hint="Optional — uses site Discord invite if empty.">
              <input
                id="kp-discord"
                type="url"
                value={config.discordUrlOverride}
                onChange={e => updateField('discordUrlOverride', e.target.value)}
                placeholder="https://discord.gg/…"
                className={inputCls}
              />
            </Field>
          </div>
        )}
      </Section>

      {/* Page settings */}
      <Section title="Page content" description="Text, instructions, and optional banner shown on /getkey." className="mb-6">
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Title" htmlFor="kp-title">
              <input
                id="kp-title"
                type="text"
                value={config.title}
                onChange={e => updateField('title', e.target.value)}
                placeholder="Get Your Key"
                className={inputCls}
              />
            </Field>
            <Field label="Subtitle" htmlFor="kp-subtitle">
              <input
                id="kp-subtitle"
                type="text"
                value={config.subtitle}
                onChange={e => updateField('subtitle', e.target.value)}
                placeholder="Complete one of the options below to receive your key."
                className={inputCls}
              />
            </Field>
          </div>

          <Field label="Extra instructions" htmlFor="kp-instructions" hint="Optional callout shown above the options list.">
            <textarea
              id="kp-instructions"
              value={config.instructions}
              onChange={e => updateField('instructions', e.target.value)}
              placeholder="e.g. Keys last 24 hours. Do not share your key."
              rows={2}
              className={textareaCls}
            />
          </Field>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Banner image" htmlFor="kp-banner" hint="Optional wide image displayed at the top.">
              <ImageUploadInput
                id="kp-banner"
                value={config.bannerImageUrl}
                onChange={url => updateField('bannerImageUrl', url)}
                placeholder="https://… or upload"
              />
            </Field>
            <Field label="Footer note" htmlFor="kp-footer" hint="Optional note shown below the options.">
              <input
                id="kp-footer"
                type="text"
                value={config.footerNote}
                onChange={e => updateField('footerNote', e.target.value)}
                placeholder="e.g. Keys reset daily at 00:00 UTC"
                className={inputCls}
              />
            </Field>
          </div>

          {config.bannerImageUrl.trim() && (
            <div className="rounded-xl overflow-hidden border border-[#26262c]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={config.bannerImageUrl} alt="Banner preview" className="w-full max-h-36 object-cover" />
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              onClick={() => persist(config, 'Page settings saved')}
              disabled={saving}
              className="btn-white h-10 px-5 text-sm disabled:opacity-50"
            >
              {saving ? <RefreshIcon size={14} className="animate-spin" /> : <CheckIcon size={14} />}
              {saving ? 'Saving…' : 'Save settings'}
            </button>
          </div>
        </div>
      </Section>

      {/* Key options */}
      <Section
        title="Key options"
        badge={<Badge>{config.providers.length}</Badge>}
        description="Linkvertise, Work.ink, Lootlabs, or direct links shown to visitors."
        actions={
          <button onClick={openAdd} className="btn-outline h-9 px-3.5 text-xs">
            <PlusIcon size={13} /> Add option
          </button>
        }
      >
        {config.providers.length === 0 ? (
          <Empty
            icon={<KeyIcon size={20} />}
            title="No key options yet"
            body="Add options like Linkvertise, Work.ink, Lootlabs, or a direct Discord link."
            action={
              <button onClick={openAdd} className="btn-white h-10 px-5 text-sm">
                <PlusIcon size={14} /> Add your first option
              </button>
            }
          />
        ) : (
          <ul className="rounded-xl border border-[#26262c] bg-black/40 divide-y divide-[#1c1c22] overflow-hidden">
            {config.providers.map((p, i) => (
              <li
                key={p.id}
                className={`flex flex-wrap sm:flex-nowrap items-center gap-3 px-4 py-3.5 transition-opacity ${p.enabled ? '' : 'opacity-55'}`}
              >
                {/* Reorder */}
                <div className="flex flex-col gap-0.5 shrink-0">
                  <button
                    data-compact
                    onClick={() => moveProvider(i, -1)}
                    disabled={i === 0 || saving}
                    className="w-6 h-5 rounded flex items-center justify-center text-[#8a8a8a] hover:text-white hover:bg-white/[0.06] disabled:opacity-20 text-[0.6rem] transition-colors"
                    aria-label={`Move ${p.name} up`}
                  >
                    ▲
                  </button>
                  <button
                    data-compact
                    onClick={() => moveProvider(i, 1)}
                    disabled={i === config.providers.length - 1 || saving}
                    className="w-6 h-5 rounded flex items-center justify-center text-[#8a8a8a] hover:text-white hover:bg-white/[0.06] disabled:opacity-20 text-[0.6rem] transition-colors"
                    aria-label={`Move ${p.name} down`}
                  >
                    ▼
                  </button>
                </div>

                {/* Icon */}
                {p.iconUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.iconUrl} alt="" className="w-10 h-10 rounded-xl object-cover shrink-0 border border-[#26262c]" />
                ) : (
                  <div className="w-10 h-10 rounded-xl border border-[#26262c] bg-[#141418] text-white font-semibold text-sm flex items-center justify-center shrink-0">
                    {p.name.charAt(0).toUpperCase() || '?'}
                  </div>
                )}

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-white truncate">{p.name}</span>
                    {p.badge && <Badge tone="good">{p.badge}</Badge>}
                  </div>
                  <p className="text-xs text-[#999] truncate mt-0.5">{p.description || p.url}</p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end pl-9 sm:pl-0">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <span className={`text-xs ${p.enabled ? 'text-success' : 'text-[#8a8a8a]'}`}>{p.enabled ? 'On' : 'Off'}</span>
                    <Switch checked={p.enabled} onChange={() => toggleProvider(i)} disabled={saving} label={`${p.name} enabled`} />
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      data-compact
                      onClick={() => openEdit(i)}
                      className="w-9 h-9 flex items-center justify-center rounded-full text-[#a3a3a3] hover:text-white hover:bg-white/[0.08] transition-colors"
                      aria-label={`Edit ${p.name}`}
                    >
                      <EditIcon size={15} />
                    </button>
                    <button
                      data-compact
                      onClick={() => setDeleteIndex(i)}
                      className="w-9 h-9 flex items-center justify-center rounded-full text-[#a3a3a3] hover:text-danger hover:bg-danger/10 transition-colors"
                      aria-label={`Delete ${p.name}`}
                    >
                      <TrashIcon size={15} />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* Add/Edit option modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editIndex === null ? 'Add key option' : 'Edit key option'}
        maxWidth="max-w-[560px]"
      >
        <div className="flex flex-col gap-4">
          <div className="mx-auto w-full max-w-xs rounded-3xl border border-white/20 p-4 bg-gradient-to-br from-zinc-800 to-black break-words"><p className="text-xs text-zinc-400 mb-3">Mobile preview · {form.enabled?"Enabled":"Hidden"}</p><strong>{form.name||"Provider"} {form.badge}</strong><p className="text-sm text-zinc-300 my-2">{form.description}</p><p className="text-xs">{[form.keyDuration,form.checkpoints].filter(Boolean).join(" · ")}</p><span className="btn-white w-full mt-4 h-10">{form.buttonText||"Get key"}</span></div>
          <Field label="Name *" htmlFor="prov-name">
            <input
              id="prov-name"
              type="text"
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Linkvertise"
              className={inputCls}
              autoFocus
            />
          </Field>
          <Field label="Link URL *" htmlFor="prov-url">
            <input
              id="prov-url"
              type="url"
              value={form.url}
              onChange={e => setForm({ ...form, url: e.target.value })}
              placeholder="https://…"
              className={inputCls}
            />
          </Field>
          <Field label="Description" htmlFor="prov-desc" hint="Optional short note shown under the name.">
            <input
              id="prov-desc"
              type="text"
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              placeholder="e.g. Complete 2 steps — key lasts 24 hours"
              className={inputCls}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Badge" htmlFor="prov-badge">
              <input
                id="prov-badge"
                type="text"
                value={form.badge}
                onChange={e => setForm({ ...form, badge: e.target.value })}
                placeholder="e.g. Fastest"
                className={inputCls}
              />
            </Field>
            <Field label="Icon" htmlFor="prov-icon">
              <ImageUploadInput
                id="prov-icon"
                value={form.iconUrl}
                onChange={url => setForm({ ...form, iconUrl: url })}
                placeholder="https://… or upload"
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Key duration" htmlFor="prov-duration">
              <input
                id="prov-duration"
                type="text"
                value={form.keyDuration}
                onChange={e => setForm({ ...form, keyDuration: e.target.value })}
                placeholder="24 hours"
                className={inputCls}
              />
            </Field>
            <Field label="Checkpoints" htmlFor="prov-checkpoints">
              <input
                id="prov-checkpoints"
                type="text"
                value={form.checkpoints}
                onChange={e => setForm({ ...form, checkpoints: e.target.value })}
                placeholder="2 checkpoints"
                className={inputCls}
              />
            </Field>
            <Field label="Button text" htmlFor="prov-btntext">
              <input
                id="prov-btntext"
                type="text"
                value={form.buttonText}
                onChange={e => setForm({ ...form, buttonText: e.target.value })}
                placeholder="Get key"
                className={inputCls}
              />
            </Field>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#181818]">
            <button onClick={() => setModalOpen(false)} className="h-10 px-4 rounded-full text-sm text-[#a3a3a3] hover:text-white">
              Cancel
            </button>
            <button onClick={submitProvider} className="btn-white h-10 px-5 text-sm">
              <CheckIcon size={15} />
              {editIndex === null ? 'Add option' : 'Save changes'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete confirm modal */}
      <Modal isOpen={deleteIndex !== null} onClose={() => setDeleteIndex(null)} title="Delete option?" maxWidth="max-w-[420px]">
        <p className="text-sm text-[#a3a3a3]">
          Delete{' '}
          <span className="font-medium text-white">
            {deleteIndex !== null ? config.providers[deleteIndex]?.name : ''}
          </span>
          ? This cannot be undone.
        </p>
        <div className="flex justify-end gap-2 mt-6">
          <button onClick={() => setDeleteIndex(null)} className="h-10 px-4 rounded-full text-sm text-[#a3a3a3] hover:text-white">
            Cancel
          </button>
          <button onClick={confirmDelete} className={btnDanger}>
            <TrashIcon size={14} /> Delete
          </button>
        </div>
      </Modal>
    </div>
  )
}
