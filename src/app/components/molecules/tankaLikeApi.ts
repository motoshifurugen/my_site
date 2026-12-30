import { BASE_PATH } from '@/config/basePath'

// /api/tanka-likes の GET・POST が返す項目のうち、いいねボタンが読むもの
type TankaLike = { likeCount: number; isLiked: boolean }

export const fetchTankaLike = async (
  tweetId: string,
): Promise<TankaLike | null> => {
  try {
    const response = await fetch(
      `${BASE_PATH}/api/tanka-likes?tweetId=${tweetId}`,
    )
    if (!response.ok) {
      return null
    }
    const data: TankaLike = await response.json()
    return { likeCount: data.likeCount, isLiked: data.isLiked }
  } catch (error) {
    console.error('いいね情報の取得に失敗しました:', error)
    return null
  }
}

export const postTankaLike = async (
  tweetId: string,
  liked: boolean,
): Promise<TankaLike | null> => {
  try {
    const response = await fetch(`${BASE_PATH}/api/tanka-likes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tweetId, liked }),
    })
    if (!response.ok) {
      throw new Error('APIリクエストが失敗しました')
    }
    const data: TankaLike = await response.json()
    return { likeCount: data.likeCount, isLiked: data.isLiked }
  } catch (error) {
    console.error('いいねの更新に失敗しました:', error)
    return null
  }
}
