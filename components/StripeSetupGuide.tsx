'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  ChevronDownIcon, CopyIcon, CheckIcon, AlertIcon, ExternalIcon, LockIcon, MailIcon,
} from '@/components/Icons'
import { useToast } from '@/components/Toast'

function getAdminKey() {
  if (typeof window === 'undefined') return 'voidhub123'
  return localStorage.getItem('voidhub_password') || 'voidhub123'
}

interface StripeStatus {
  configured: boolean
  webhookConfigured: boolean
  emailConfigured: boolean
  ok: boolean
  testMode: boolean | null
  message: string
}

function CopyField({ label, value }: { label: string; value: string }) {
  const { showToast } = useToast()
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      showToast(`Copied ${label}`, 'success')
      setTimeout(() => setCopied(false), 1500)
    } catch {
      showToast('Could not copy — select and copy manually', 'error')
    }
  }

  return (
    <div className="flex items-center gap-2 bg-black border border-[#26262c] rounded-xl px-3 py-2 mt-2">
      <code data-selectable className="flex-1 font-gmono text-xs text-[#e4e4e9] break-all select-text">{value}</code>
      <button
        type="button"
        data-compact
        onClick={copy}
        aria-label={`Copy ${label}`}
        className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg text-[#a3a3a3] hover:text-white hover:bg-white/10 transition-colors"
      >
        {copied ? <CheckIcon size={13} className="text-success" /> : <CopyIcon size={13} />}
      </button>
    </div>
  )
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="shrink-0 w-6 h-6 rounded-full bg-[#1b1b20] border border-[#323239] flex items-center justify-center font-gmono text-[0.65rem] text-[#e4e4e9]">
        {n}
      </span>
      <div className="flex-1 pb-5 border-l border-[#26262c] ml-3 pl-6 -mt-1 last:border-transparent last:pb-0">
        <p className="text-sm font-medium text-white mb-1">{title}</p>
        <div className="text-xs text-[#a3a3a3] leading-relaxed">{children}</div>
      </div>
    </div>
  )
}

export default function StripeSetupGuide() {
  const [status, setStatus] = useState<StripeStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [webhookUrl, setWebhookUrl] = useState('https://yourdomain.com/api/shop/webhook')
  const [openedOnce, setOpenedOnce] = useState(false)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setWebhookUrl(`${window.location.origin}/api/shop/webhook`)
    }
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/stripe-status', { headers: { 'x-admin-key': getAdminKey() } })
      const data = await res.json()
      setStatus(data)
      // Auto-expand the guide until Stripe is fully wired up, then default to collapsed.
      if (!openedOnce) {
        setOpen(!(data.configured && data.ok && data.webhookConfigured))
        setOpenedOnce(true)
      }
    } catch {
      setStatus(null)
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { load() }, [load])

  const fullyReady = status?.configured && status.ok && status.webhookConfigured

  return (
    <div className="admin-section rounded-2xl border border-[#26262c] mb-6 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className={`shrink-0 w-9 h-9 rounded-xl flex items-center justify-center border ${
            loading ? 'bg-[#1b1b20] border-[#323239] text-[#a3a3a3]'
              : fullyReady ? 'bg-success/10 border-success/30 text-success'
              : 'bg-warning/10 border-warning/30 text-warning'
          }`}>
            <LockIcon size={16} />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-white">Stripe setup guide</p>
            <p className="text-xs text-[#999] truncate">
              {loading
                ? 'Checking connection…'
                : status?.configured
                  ? status.ok
                    ? `${status.testMode ? 'Test mode' : 'Live mode'}${status.webhookConfigured ? ' · webhook connected' : ' · webhook secret missing'}`
                    : 'Secret key set but Stripe rejected it'
                  : 'Not connected yet — payments are disabled'}
            </p>
          </div>
        </div>
        <ChevronDownIcon size={18} className={`shrink-0 text-[#a3a3a3] transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>

      <div className="grid transition-all duration-300 ease-out" style={{ gridTemplateRows: open ? '1fr' : '0fr' }}>
        <div className="overflow-hidden">
          <div className="px-5 pb-6 pt-1 border-t border-[#222228]">
            {!loading && status && !status.ok && status.configured && (
              <div className="flex items-start gap-2 bg-danger/10 border border-danger/30 rounded-xl px-3.5 py-2.5 mb-5 mt-4">
                <AlertIcon size={14} className="text-danger shrink-0 mt-0.5" />
                <p className="text-xs text-danger">{status.message}</p>
              </div>
            )}

            <div className="mt-5">
              <Step n={1} title="Create a Stripe account">
                Sign up at{' '}
                <a href="https://dashboard.stripe.com/register" target="_blank" rel="noopener noreferrer" className="text-white underline underline-offset-2 inline-flex items-center gap-1">
                  stripe.com <ExternalIcon size={10} />
                </a>{' '}
                if you don&apos;t have one yet. Free to create — Stripe only takes a cut per transaction.
              </Step>

              <Step n={2} title="Add your secret key">
                In the Stripe Dashboard, go to{' '}
                <a href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noopener noreferrer" className="text-white underline underline-offset-2 inline-flex items-center gap-1">
                  Developers → API keys <ExternalIcon size={10} />
                </a>{' '}
                and copy your <strong className="text-white">Secret key</strong>. In Vercel, go to your
                project → Settings → Environment Variables and add it as:
                <CopyField label="STRIPE_SECRET_KEY" value="STRIPE_SECRET_KEY" />
              </Step>

              <Step n={3} title="Create the webhook endpoint">
                Still in Stripe, go to{' '}
                <a href="https://dashboard.stripe.com/webhooks" target="_blank" rel="noopener noreferrer" className="text-white underline underline-offset-2 inline-flex items-center gap-1">
                  Developers → Webhooks <ExternalIcon size={10} />
                </a>{' '}
                → Add endpoint. Paste this as the endpoint URL:
                <CopyField label="webhook URL" value={webhookUrl} />
                Select <strong className="text-white">checkout.session.completed</strong> and
                <strong className="text-white"> checkout.session.async_payment_succeeded</strong>. The store also
                verifies payment when the buyer returns to the success page, but webhooks are still needed if they close it.
              </Step>

              <Step n={4} title="Add the webhook signing secret">
                After creating the endpoint, Stripe shows a{' '}
                <strong className="text-white">Signing secret</strong> (starts with{' '}
                <code className="text-[#e4e4e9]">whsec_</code>). Add it in Vercel as:
                <CopyField label="STRIPE_WEBHOOK_SECRET" value="STRIPE_WEBHOOK_SECRET" />
                This is what proves a payment notification actually came from Stripe — without it, keys never
                get delivered after checkout.
              </Step>

              <Step n={5} title="Redeploy">
                New environment variables only apply after a fresh deploy — trigger one from Vercel (or push
                any commit) once both values are saved.
              </Step>

              <Step n={6} title="Enable Adaptive Pricing (optional)">
                In Stripe →{' '}
                <a href="https://dashboard.stripe.com/settings/adaptive-pricing" target="_blank" rel="noopener noreferrer" className="text-white underline underline-offset-2 inline-flex items-center gap-1">
                  Settings → Adaptive Pricing <ExternalIcon size={10} />
                </a>{' '}
                → turn it on. Stripe then auto-converts your prices to each buyer&apos;s local currency at
                checkout — no code changes needed here.
              </Step>

              <Step n={7} title="Email delivery backup (optional)">
                <span className={`inline-flex items-center gap-1 mb-1 ${status?.emailConfigured ? 'text-success' : 'text-[#999]'}`}>
                  <MailIcon size={11} />{status?.emailConfigured ? 'Configured' : 'Not configured'}
                </span>
                <br />
                Add a free API key from{' '}
                <a href="https://resend.com" target="_blank" rel="noopener noreferrer" className="text-white underline underline-offset-2 inline-flex items-center gap-1">
                  resend.com <ExternalIcon size={10} />
                </a>{' '}
                as <code className="text-[#e4e4e9]">RESEND_API_KEY</code> to also email the key to buyers as a
                backup to the on-page reveal.
              </Step>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
