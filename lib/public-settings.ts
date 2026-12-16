'use client'

// Share simultaneous reads without caching maintenance or admin changes.
let pending: Promise<Response> | undefined
export function fetchPublicSettings(): Promise<Response> {
  if (!pending) {
    pending = fetch('/api/public/settings', { cache: 'no-store' })
      .finally(() => { pending = undefined })
  }
  return pending.then(response => response.clone())
}
