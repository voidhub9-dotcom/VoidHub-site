'use client'

import { useRef, useState } from 'react'

/**
 * Admin image field that accepts BOTH a pasted URL and a direct upload
 * from the device. Uploading posts to /api/admin/upload and fills the
 * value with the returned same-origin URL.
 */

function getAdminKey() {
  if (typeof window === 'undefined') return 'voidhub123'
  return localStorage.getItem('voidhub_password') || 'voidhub123'
}

interface ImageUploadInputProps {
  id: string
  value: string
  onChange: (url: string) => void
  placeholder?: string
  /** Extra class for the wrapper */
  className?: string
}

export default function ImageUploadInput({
  id,
  value,
  onChange,
  placeholder = 'https://... or upload',
  className = '',
}: ImageUploadInputProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [previewErr, setPreviewErr] = useState(false)

  const handleFile = async (file: File) => {
    setError('')
    setUploading(true)
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { 'x-admin-key': getAdminKey() },
        body: form,
      })
      const data = await res.json()
      if (!res.ok || !data.url) throw new Error(data.error || 'Upload failed')
      setPreviewErr(false)
      onChange(data.url)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className={className}>
      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          value={value}
          onChange={e => { setPreviewErr(false); onChange(e.target.value) }}
          placeholder={placeholder}
          className="w-full h-11 px-4 rounded-xl bg-black border border-[#262626] text-white text-[16px] md:text-sm placeholder:text-[#666] focus:outline-none focus:border-[#6b6b6b] focus:shadow-[0_0_0_4px_rgba(255,255,255,0.05)] transition-all flex-1 min-w-0"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="btn-outline shrink-0 h-11 px-4 text-xs disabled:opacity-50 disabled:pointer-events-none"
        >
          {uploading ? 'Uploading…' : 'Upload'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
          className="sr-only"
          aria-label="Upload image from device"
          onChange={e => {
            const f = e.target.files?.[0]
            if (f) handleFile(f)
          }}
        />
      </div>
      {error && <p className="font-body text-xs text-danger mt-1.5">{error}</p>}
      {value.trim() && (
        <div className="mt-2 flex items-center gap-2.5">
          {!previewErr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value}
              alt="Preview"
              onError={() => setPreviewErr(true)}
              className="h-9 w-9 rounded-lg object-cover border border-[#262626] bg-[#141414]"
            />
          ) : (
            <span className="h-9 px-2.5 rounded-lg border border-warning/30 bg-warning/10 text-warning text-[0.7rem] inline-flex items-center">
              Preview unavailable
            </span>
          )}
          <button
            type="button"
            data-compact
            onClick={() => { setPreviewErr(false); onChange('') }}
            className="h-7 px-2 rounded-md text-xs text-[#a3a3a3] hover:text-danger transition-colors"
          >
            Remove
          </button>
        </div>
      )}
    </div>
  )
}
