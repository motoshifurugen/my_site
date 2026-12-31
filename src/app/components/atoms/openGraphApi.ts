import { apiBaseUrl } from '@/config/basePath'
import type { OpenGraphData } from '@/types/openGraph'

export const fetchOpenGraphData = async (
  url: string,
): Promise<OpenGraphData | null> => {
  try {
    const response = await fetch(
      `${apiBaseUrl()}/og-fetch?url=${encodeURIComponent(url)}`,
    )
    if (!response.ok) {
      return null
    }
    const data: OpenGraphData = await response.json()
    return data
  } catch (error) {
    console.error('OG データの取得に失敗しました:', error)
    return null
  }
}
