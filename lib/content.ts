export const defaults = { announcement: '', destination: '/updates', notes: '', until: '' }
export function content(raw: string | null) {
  const data = JSON.parse(raw || '{}')
  const result = { ...defaults }
  for (const k of Object.keys(defaults) as (keyof typeof defaults)[]) {
    if (typeof data[k] === 'string') result[k] = data[k].trim().slice(0, k === 'notes' ? 5000 : 160)
  }
  if (!/^\/[a-z0-9/_-]*$/i.test(result.destination)) result.destination = '/updates'
  if (!Number.isFinite(Date.parse(result.until))) result.until = ''
  return result
}
