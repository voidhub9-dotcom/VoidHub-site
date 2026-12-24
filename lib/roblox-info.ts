'use client'

import useSWR from 'swr'

export interface RobloxInfo {
  thumbnail: string
  banner: string
  playing: number | null
  visits: number | null
}

async function fetchInfo(url: string): Promise<RobloxInfo> {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Roblox info unavailable')
  return response.json()
}

// Deduplicate requests across cards and sheets. Keep the last good data on errors.
export function useRobloxInfo(placeId?: string) {
  const key = placeId && /^\d+$/.test(placeId) ? '/api/roblox?gameId=' + placeId : null
  const { data } = useSWR<RobloxInfo>(key, fetchInfo, {
    refreshInterval: 300_000,
    dedupingInterval: 60_000,
    focusThrottleInterval: 60_000,
    errorRetryCount: 2,
  })
  return data ?? null
}

/** Place ID from the stored field or the Roblox URL. */
export function placeIdOf(game: { placeId?: string; robloxUrl?: string }) {
  if (game.placeId && /^\d+$/.test(game.placeId)) return game.placeId
  return game.robloxUrl?.match(/games\/(\d+)/)?.[1]
}

export const compact = (n: number) =>
  new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n)

export const isNewGame = (createdAt?: string) =>
  !!createdAt && Date.now() - new Date(createdAt).getTime() < 7 * 24 * 60 * 60 * 1000
