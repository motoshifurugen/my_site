import type { TankaResponse } from '@/types/tanka'

interface CacheEntry {
  data: TankaResponse
  expiresAt: number
}

interface CacheStore {
  [key: string]: CacheEntry
}

const cacheStore: CacheStore = {}

const CACHE_DURATION_MS = 5 * 60 * 1000

const CACHE_KEY_PREFIX = 'tanka-'

const isExpired = (entry: CacheEntry, now: number): boolean =>
  now > entry.expiresAt

export const getCacheKey = (page: number, limit: number): string =>
  `${CACHE_KEY_PREFIX}${page}-${limit}`

export const getFromCache = (
  key: string,
  now: number = Date.now(),
): TankaResponse | null => {
  const entry = cacheStore[key]
  if (!entry) return null

  if (isExpired(entry, now)) {
    delete cacheStore[key]
    return null
  }

  return entry.data
}

export const setCache = (
  key: string,
  data: TankaResponse,
  now: number = Date.now(),
): void => {
  cacheStore[key] = {
    data,
    expiresAt: now + CACHE_DURATION_MS,
  }
}

export const clearCache = (): void => {
  Object.keys(cacheStore).forEach((key) => {
    if (key.startsWith(CACHE_KEY_PREFIX)) {
      delete cacheStore[key]
    }
  })
}

export const clearExpiredCache = (now: number = Date.now()): void => {
  Object.keys(cacheStore).forEach((key) => {
    if (isExpired(cacheStore[key], now)) {
      delete cacheStore[key]
    }
  })
}
