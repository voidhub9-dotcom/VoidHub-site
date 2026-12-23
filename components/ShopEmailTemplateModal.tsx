'use client'

import { useState, useEffect, useMemo } from 'react'
import { useToast } from '@/components/Toast'
import { renderShopEmail, type ShopEmailTemplate } from '@/lib/shop-email-render'

interface ShopEmailTemplateModalProps {
  onClose: () => void
}

function getAdminKey() {
  if (typeof window === 'undefined') return 'voidhub123'
  return localStorage.getItem('voidhub_password') || 'voidhub123'
}

const inputCls =
  'w-full px-3 py-2.5 bg-black-surface border border-border-mid rounded-lg text-white font-body text-sm ' +
  'placeholder:text-silver-muted focus:outline-none focus:border-white focus:shadow-[0_0_0_1px_rgba(255,255,255,0.35)] transition-all'

const labelCls = 'block font-heading text-[0.62rem] tracking-widest text-silver-mid uppercase mb-1.5'

const FIELDS: { key: keyof ShopEmailTemplate; label: string; multiline?: boolean }[] = [
  { key: 'subject', label: 'Subject line' },
  { key: 'heading', label: 'Heading' },
  { key: 'introText', label: 'Intro text (below the key)', multiline: true },
  { key: 'footerNote', label: 'Footer note', multiline: true },
]

const SAMPLE = {
  productName: 'VoidHub Lifetime Key',
  durationLabel: 'Lifetime',
  keyValues: ['VOID-XXXX-XXXX-XXXX', 'VOID-YYYY-YYYY-YYYY'],
  orderId: 'cs_test_a1B2c3D4e5F6',
}

export default function ShopEmailTemplateModal({ onClose }: ShopEmailTemplateModalProps) {
  const { showToast } = useToast()
  const [template, setTemplate] = useState<ShopEmailTemplate | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [singleKey, setSingleKey] = useState(false)

  useEffect(() => {
    fetch('/api/admin/shop/email-template', { headers: { 'x-admin-key': getAdminKey() } })
      .then(r => r.json())
      .then(data => setTemplate(data))
      .catch(() => showToast('Failed to load template', 'error'))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const preview = useMemo(() => {
    if (!template) return null
    return renderShopEmail(
      { ...SAMPLE, keyValues: singleKey ? SAMPLE.keyValues.slice(0, 1) : SAMPLE.keyValues },
      template,
    )
  }, [template, singleKey])

  const handleSave = async () => {
    if (!template) return
    setSaving(true)
    try {
      const res = await fetch('/api/admin/shop/email-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': getAdminKey() },
        body: JSON.stringify(template),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`)
      showToast('Email template saved', 'success')
      onClose()
    } catch (e: any) {
      showToast(e.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  if (loading || !template) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      {/* Form */}
      <div className="flex flex-col gap-4 lg:w-[320px] shrink-0">
        <p className="font-body text-xs text-silver-muted leading-relaxed">
          Controls the wording of the key-delivery email (the layout — logo, key box, gradient accent — stays fixed).
          Use <code className="text-silver-light">{'{product}'}</code>, <code className="text-silver-light">{'{duration}'}</code>,{' '}
          <code className="text-silver-light">{'{key}'}</code>, or <code className="text-silver-light">{'{orderId}'}</code> anywhere
          to insert those values.
        </p>

        {FIELDS.map(field => (
          <div key={field.key}>
            <label htmlFor={`email-${field.key}`} className={labelCls}>{field.label}</label>
            {field.multiline ? (
              <textarea
                id={`email-${field.key}`}
                value={template[field.key]}
                onChange={e => setTemplate({ ...template, [field.key]: e.target.value })}
                rows={2}
                className={`${inputCls} resize-none`}
              />
            ) : (
              <input
                id={`email-${field.key}`}
                type="text"
                value={template[field.key]}
                onChange={e => setTemplate({ ...template, [field.key]: e.target.value })}
                className={inputCls}
              />
            )}
          </div>
        ))}

        <div className="flex justify-end gap-2 mt-2 pt-3 border-t border-[#181818]">
          <button onClick={onClose} disabled={saving}
            className="h-10 px-4 rounded-full text-sm text-[#a3a3a3] hover:text-white transition-colors disabled:opacity-50">
            Cancel
          </button>
          <button onClick={handleSave} disabled={saving} className="btn-white h-10 px-5 text-sm disabled:opacity-50">
            {saving ? 'Saving…' : 'Save template'}
          </button>
        </div>
      </div>

      {/* Live preview */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex items-center justify-between mb-1.5">
          <span className={`${labelCls} !mb-0`}>Live preview</span>
          <button
            type="button"
            data-compact
            onClick={() => setSingleKey(s => !s)}
            className="h-7 px-2 rounded-md text-xs text-[#a3a3a3] hover:text-white transition-colors"
          >
            {singleKey ? 'Show as 2 keys' : 'Show as 1 key'}
          </button>
        </div>
        <p className="font-body text-[0.68rem] text-silver-muted mb-2">
          Subject: <span className="text-silver-light">{preview?.subject}</span>
        </p>
        <div className="flex-1 min-h-[420px] rounded-xl overflow-hidden border border-border-dim bg-white">
          <iframe
            title="Email preview"
            srcDoc={preview?.html}
            sandbox=""
            className="w-full h-full min-h-[420px]"
          />
        </div>
      </div>
    </div>
  )
}
