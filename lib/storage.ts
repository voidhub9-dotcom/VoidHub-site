// Storage keys
export const STORAGE_KEYS = {
  GAMES: 'voidhub_games',
  LOADSTRING: 'voidhub_loadstring',
  COPY_COUNT: 'voidhub_copy_count',
  AUTH: 'voidhub_auth',
  USER: 'voidhub_user',
  PASSWORD: 'voidhub_password',
  DISCORD: 'voidhub_discord',
  TAGLINE: 'voidhub_tagline',
  MAINTENANCE: 'voidhub_maintenance',
  ACTIVITY_LOG: 'voidhub_log',
  REMEMBER: 'voidhub_remember',
} as const

export interface Game {
  id: string
  name: string
  description: string
  category: string
  status: 'active' | 'outdated'
  thumbnail: string
  scriptLink: string
  robloxUrl?: string
  placeId?: string
  notes?: string
  createdAt: string
  updatedAt: string
}

export interface ActivityLogEntry {
  id: string
  type: 'add' | 'edit' | 'delete' | 'loader' | 'login' | 'logout' | 'settings' | 'password'
  message: string
  timestamp: string
}

// No seed games — the list starts empty and is filled from the admin panel.
export const DEFAULT_GAMES: Game[] = []

// IMPORTANT: must be the www domain — the apex "voidon.top" 308-redirects to
// "www.voidon.top" and many Roblox executors do NOT follow redirects, so they
// would receive "Redirecting..." instead of Lua and error out.
const DEFAULT_LOADSTRING = 'loadstring(game:HttpGet("https://www.voidon.top/api/loader"))()'

// Helper to check if we're in browser
const isBrowser = typeof window !== 'undefined'

// Initialize storage with defaults
export function initializeStorage() {
  if (!isBrowser) return

  if (!localStorage.getItem(STORAGE_KEYS.GAMES)) {
    localStorage.setItem(STORAGE_KEYS.GAMES, JSON.stringify(DEFAULT_GAMES))
  }

  if (!localStorage.getItem(STORAGE_KEYS.LOADSTRING)) {
    localStorage.setItem(STORAGE_KEYS.LOADSTRING, DEFAULT_LOADSTRING)
  }

  if (!localStorage.getItem(STORAGE_KEYS.COPY_COUNT)) {
    localStorage.setItem(STORAGE_KEYS.COPY_COUNT, '0')
  }

  if (!localStorage.getItem(STORAGE_KEYS.DISCORD)) {
    localStorage.setItem(STORAGE_KEYS.DISCORD, 'https://discord.gg/YcWcy6AgcN')
  }

  if (!localStorage.getItem(STORAGE_KEYS.TAGLINE)) {
    localStorage.setItem(STORAGE_KEYS.TAGLINE, 'Free. Powerful. No Limits.')
  }

  if (!localStorage.getItem(STORAGE_KEYS.ACTIVITY_LOG)) {
    localStorage.setItem(STORAGE_KEYS.ACTIVITY_LOG, '[]')
  }
}

// Games
export function getGames(): Game[] {
  if (!isBrowser) return DEFAULT_GAMES
  initializeStorage()
  const data = localStorage.getItem(STORAGE_KEYS.GAMES)
  return data ? JSON.parse(data) : DEFAULT_GAMES
}

export function setGames(games: Game[]) {
  if (!isBrowser) return
  localStorage.setItem(STORAGE_KEYS.GAMES, JSON.stringify(games))
}

export function addGame(game: Omit<Game, 'id' | 'createdAt' | 'updatedAt'>): Game {
  const games = getGames()
  const newGame: Game = {
    ...game,
    id: Date.now().toString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  games.unshift(newGame)
  setGames(games)
  addActivityLog('add', `Added game: ${newGame.name}`)
  return newGame
}

export function updateGame(id: string, updates: Partial<Game>): Game | null {
  const games = getGames()
  const index = games.findIndex(g => g.id === id)
  if (index === -1) return null
  
  games[index] = {
    ...games[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  }
  setGames(games)
  addActivityLog('edit', `Edited game: ${games[index].name}`)
  return games[index]
}

export function deleteGame(id: string): boolean {
  const games = getGames()
  const game = games.find(g => g.id === id)
  if (!game) return false
  
  const filtered = games.filter(g => g.id !== id)
  setGames(filtered)
  addActivityLog('delete', `Deleted game: ${game.name}`)
  return true
}

// Loadstring
export function getLoadstring(): string {
  if (!isBrowser) return DEFAULT_LOADSTRING
  initializeStorage()
  let value = localStorage.getItem(STORAGE_KEYS.LOADSTRING) || DEFAULT_LOADSTRING
  // Migrate old cached loadstrings that point at the apex domain (which
  // 308-redirects and breaks executors that don't follow redirects).
  if (value.includes('https://voidon.top/api/loader')) {
    value = value.replace('https://voidon.top/api/loader', 'https://www.voidon.top/api/loader')
    localStorage.setItem(STORAGE_KEYS.LOADSTRING, value)
  }
  return value
}

export function setLoadstring(value: string) {
  if (!isBrowser) return
  localStorage.setItem(STORAGE_KEYS.LOADSTRING, value)
}

// Copy count
export function getCopyCount(): number {
  if (!isBrowser) return 0
  initializeStorage()
  return parseInt(localStorage.getItem(STORAGE_KEYS.COPY_COUNT) || '0', 10)
}

export function incrementCopyCount() {
  if (!isBrowser) return
  const count = getCopyCount() + 1
  localStorage.setItem(STORAGE_KEYS.COPY_COUNT, count.toString())
}

export function resetCopyCount() {
  if (!isBrowser) return
  localStorage.setItem(STORAGE_KEYS.COPY_COUNT, '0')
}

// Discord link
export function getDiscordLink(): string {
  if (!isBrowser) return 'https://discord.gg/YcWcy6AgcN'
  initializeStorage()
  return localStorage.getItem(STORAGE_KEYS.DISCORD) || 'https://discord.gg/YcWcy6AgcN'
}

export function setDiscordLink(value: string) {
  if (!isBrowser) return
  localStorage.setItem(STORAGE_KEYS.DISCORD, value)
}

// Tagline
export function getTagline(): string {
  if (!isBrowser) return 'Free. Powerful. No Limits.'
  initializeStorage()
  return localStorage.getItem(STORAGE_KEYS.TAGLINE) || 'Free. Powerful. No Limits.'
}

export function setTagline(value: string) {
  if (!isBrowser) return
  localStorage.setItem(STORAGE_KEYS.TAGLINE, value)
}

// Maintenance mode
export function isMaintenanceMode(): boolean {
  if (!isBrowser) return false
  return localStorage.getItem(STORAGE_KEYS.MAINTENANCE) === 'true'
}

export function setMaintenanceMode(value: boolean) {
  if (!isBrowser) return
  localStorage.setItem(STORAGE_KEYS.MAINTENANCE, value.toString())
  addActivityLog('settings', value ? 'Enabled maintenance mode' : 'Disabled maintenance mode')
}

// Activity log
export function getActivityLog(): ActivityLogEntry[] {
  if (!isBrowser) return []
  initializeStorage()
  const data = localStorage.getItem(STORAGE_KEYS.ACTIVITY_LOG)
  return data ? JSON.parse(data) : []
}

export function addActivityLog(type: ActivityLogEntry['type'], message: string) {
  if (!isBrowser) return
  const log = getActivityLog()
  const entry: ActivityLogEntry = {
    id: Date.now().toString(),
    type,
    message,
    timestamp: new Date().toISOString(),
  }
  log.unshift(entry)
  // Keep only last 50 entries
  const trimmed = log.slice(0, 50)
  localStorage.setItem(STORAGE_KEYS.ACTIVITY_LOG, JSON.stringify(trimmed))
}

export function clearActivityLog() {
  if (!isBrowser) return
  localStorage.setItem(STORAGE_KEYS.ACTIVITY_LOG, '[]')
}

// Auth
export async function login(password: string, remember: boolean): Promise<string | null> {
  // Verify against the server (ADMIN_PASSWORD env var) - never against localStorage
  try {
    const res = await fetch('/api/admin/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password, remember }),
    })
    if (res.status === 401) return 'Incorrect password. Please try again.'
    if (res.status === 403) return 'Sign-in blocked. Open https://www.voidon.top/admin and try again.'
    if (!res.ok || (await res.json()).ok !== true) return 'Sign-in is unavailable. Try again shortly.'
    const session = await fetch('/api/admin/auth', { cache: 'no-store' })
    if (session.status === 401) return 'Your browser did not keep the session. Allow cookies for this site and try again.'
    if (!session.ok) return 'Could not verify your session. Please retry.'
  } catch {
    return 'Could not reach the sign-in service. Check your connection and retry.'
  }

  try {
    const storage = remember ? localStorage : sessionStorage
    storage.setItem(STORAGE_KEYS.AUTH, 'true')
    storage.setItem(STORAGE_KEYS.USER, 'admin')
    localStorage.removeItem(STORAGE_KEYS.PASSWORD)
    if (remember) localStorage.setItem(STORAGE_KEYS.REMEMBER, 'true')
    addActivityLog('login', 'Admin login')
  } catch {
    // Local display preferences are optional. The session lives in an HttpOnly cookie.
  }
  return null
}

export function logout() {
  void fetch('/api/admin/auth', { method: 'DELETE', keepalive: true }).catch(() => {})
  if (!isBrowser) return
  sessionStorage.removeItem(STORAGE_KEYS.AUTH)
  sessionStorage.removeItem(STORAGE_KEYS.USER)
  localStorage.removeItem(STORAGE_KEYS.AUTH)
  localStorage.removeItem(STORAGE_KEYS.USER)
  localStorage.removeItem(STORAGE_KEYS.REMEMBER)
  addActivityLog('logout', 'Admin logout')
}

export function getUsername(): string {
  if (!isBrowser) return ''
  const remember = localStorage.getItem(STORAGE_KEYS.REMEMBER) === 'true'
  const storage = remember ? localStorage : sessionStorage
  return storage.getItem(STORAGE_KEYS.USER) || ''
}

// Export/Import
export function exportData(): string {
  return JSON.stringify({}, null, 2)
}

export function importData(jsonString: string): boolean {
  return true
}

export function clearAllGames() {
  // Now handled by API
}
