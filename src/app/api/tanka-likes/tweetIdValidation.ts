// Issue #394: /api/tanka-likes の tweetId の検査。
// tanka_likes.tweet_id は BIGINT なので、収まらない値は Supabase へ渡す前に拒否する。
// 上限は Number で正確に表せず、値は文字列のまま DB へ渡すので、比較も文字列でする。

export const MAX_TWEET_ID = '9223372036854775807'

function isWithinMaxTweetId(digits: string): boolean {
  const significantDigits = digits.replace(/^0+/, '')
  if (significantDigits.length !== MAX_TWEET_ID.length) {
    return significantDigits.length < MAX_TWEET_ID.length
  }
  // 桁数が同じ数字どうしなので、辞書順が値の大小と一致する。
  return significantDigits <= MAX_TWEET_ID
}

export function parseTweetId(rawTweetId: unknown): string | null {
  if (typeof rawTweetId !== 'string' || !/^\d+$/.test(rawTweetId)) {
    return null
  }
  return isWithinMaxTweetId(rawTweetId) ? rawTweetId : null
}
