export type Links = { websiteUrl?: string; discordUrl?: string }

function httpsLink(value: unknown) {
  if (
    typeof value !== 'string' ||
    value.length > 2048 ||
    !/^https:\/\//i.test(value.trim())
  )
    return
  try {
    const url = new URL(value)
    if (url.username || url.password || url.port || !url.hostname.includes('.'))
      return
    if (
      /\.(?:exe|apk|ipa|msi|zip|dmg|rar|bat|cmd|ps1|jar)$/i.test(url.pathname)
    )
      return
    return url
  } catch {
    return
  }
}

export function links(website: unknown, discord: unknown): Links {
  const site = httpsLink(website)
  const invite = httpsLink(discord)
  const result: Links = {}
  if (site) result.websiteUrl = site.href
  if (
    invite &&
    (/^(www\.)?discord\.gg$/.test(invite.hostname) ||
      (/^(www\.)?discord(?:app)?\.com$/.test(invite.hostname) &&
        invite.pathname.startsWith('/invite/')) ||
      (site && site.hostname === invite.hostname && site.href !== invite.href))
  )
    result.discordUrl = invite.href
  return result
}

export function resolveLinks(saved: Links, live?: Links | null): Links {
  const custom = links(saved.websiteUrl, saved.discordUrl)
  const feed = links(live?.websiteUrl, live?.discordUrl)
  return { ...feed, ...custom }
}

export function lookup<T>(
  records: Record<string, T> | undefined,
  name: string,
): T | null {
  if (!records) return null
  const key = name.trim().toLowerCase()
  if (Object.prototype.hasOwnProperty.call(records, key)) return records[key]
  const flat = key.replace(/[^a-z0-9]/g, '')
  if (!flat) return null
  const matches = Object.keys(records).filter(
    (k) => k.replace(/[^a-z0-9]/g, '') === flat,
  )
  return matches.length === 1 ? records[matches[0]] : null
}
