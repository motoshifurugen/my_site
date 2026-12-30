import { apiBaseUrl } from '@/config/basePath'

// /api/likes の GET・POST が返す項目のうち、いいねボタンが読むもの
type ArticleLikeResponse = { likeCount: number }

export const fetchArticleLikeCount = async (
  articleId: string,
): Promise<number | null> => {
  try {
    const response = await fetch(`${apiBaseUrl()}/likes?articleId=${articleId}`)
    if (!response.ok) {
      return null
    }
    const data: ArticleLikeResponse = await response.json()
    return data.likeCount
  } catch (error) {
    console.error('いいね数の取得に失敗しました:', error)
    return null
  }
}

export const postArticleLike = async (
  articleId: string,
  liked: boolean,
): Promise<number | null> => {
  try {
    const response = await fetch(`${apiBaseUrl()}/likes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ articleId, liked }),
    })
    if (!response.ok) {
      return null
    }
    const data: ArticleLikeResponse = await response.json()
    return data.likeCount
  } catch (error) {
    console.error('いいねの更新に失敗しました:', error)
    return null
  }
}
