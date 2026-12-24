'use client'

import { useState, useEffect } from 'react'
import { CopyIcon, CheckIcon } from '@/components/Icons'
import { getLoadstring, incrementCopyCount } from '@/lib/storage'
import { useToast } from '@/components/Toast'

/** Lua-ish highlight in greys: keywords bright, the URL string dimmer. */
function Highlighted({ code }: { code: string }) {
  const parts = code.split(/("[^"]*")/g)
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith('"') ? (
          <span key={i} className="text-[#8f8f8f]">{part.replace(/([\/.])/g, '$1\u200B')}</span>
        ) : (
          <span key={i}>
            {part.split(/(loadstring|game)/g).map((w, j) =>
              w === 'loadstring' || w === 'game'
                ? <span key={j} className="text-white">{w}</span>
                : <span key={j} className="text-[#bdbdbd]">{w}</span>,
            )}
          </span>
        ),
      )}
    </>
  )
}

const DEFAULT_LOADSTRING = 'loadstring(game:HttpGet("https://www.voidon.top/api/loader"))()'

export default function LoadstringBox({ compact = false }: { compact?: boolean }) {
  const [loadstring, setLoadstring] = useState(DEFAULT_LOADSTRING)
  const [copied, setCopied] = useState(false)
  const { showToast } = useToast()

  useEffect(() => {
    setLoadstring(getLoadstring())
  }, [])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(loadstring)
    } catch {
      const el = document.createElement('textarea')
      el.value = loadstring
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
    }
    setCopied(true)
    incrementCopyCount()
    showToast('Script copied to clipboard.', 'success')
    setTimeout(() => setCopied(false), 2000)
  }

  if (compact) return (
    <button type="button" className="btn-white" onClick={handleCopy} aria-live="polite">
      {copied ? <CheckIcon size={17} /> : <CopyIcon size={17} />}
      {copied ? 'Copied' : 'Copy script'}
    </button>
  )

  return (
    <div className="script-panel mono-card w-full !rounded-2xl overflow-hidden text-left">
      <div className="flex items-center justify-between h-9 px-4 border-b border-[#1c1c1c]">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#2e2e2e]" />
          <span className="w-2 h-2 rounded-full bg-[#2e2e2e]" />
          <span className="w-2 h-2 rounded-full bg-[#2e2e2e]" />
        </span>
        <span className="font-gmono text-[0.65rem] text-[#8a8a8a]">loader.lua</span>
      </div>
      <div className="flex items-center gap-2 sm:gap-3 pl-4 pr-2 py-2.5">
        <code data-selectable className="min-w-0 flex-1 font-gmono text-[0.7rem] sm:text-[0.78rem] md:text-[0.8rem] break-words leading-relaxed select-text">
          <Highlighted code={loadstring} /><span className="caret text-white">▍</span>
        </code>
        <button
          onClick={handleCopy}
          data-compact
          className={`shrink-0 h-9 px-3 sm:px-4 text-[0.8rem] ${copied ? 'btn-outline' : 'btn-white'}`}
          aria-label="Copy loadstring"
        >
          {copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
          <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
    </div>
  )
}
