import { BASE_PATH } from '@/config/basePath'
import type { TankaResponse } from '@/types/tanka'
import { getCacheKey, getFromCache, setCache } from './tankaCache'

const TANKA_PAGE_LIMIT = 12

export const loadTankaPage = async (page: number): Promise<TankaResponse> => {
  const cacheKey = getCacheKey(page, TANKA_PAGE_LIMIT)
  const cachedData = getFromCache(cacheKey)
  if (cachedData) {
    return cachedData
  }

  const response = await fetch(
    `${BASE_PATH}/api/tanka?page=${page}&limit=${TANKA_PAGE_LIMIT}`,
    {
      headers: {
        'Cache-Control': 'max-age=300', // ブラウザキャッシュも5分
      },
    },
  )
  if (!response.ok) {
    throw new Error('短歌データの取得に失敗しました')
  }

  const data: TankaResponse = await response.json()
  setCache(cacheKey, data)
  return data
}
