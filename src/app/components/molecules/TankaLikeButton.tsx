'use client'

import { Heart } from 'lucide-react'
import { useEffect, useState } from 'react'
import { fetchTankaLike, postTankaLike } from './tankaLikeApi'

interface TankaLikeButtonProps {
  tweetId: string
  initialLiked?: boolean
  initialLikeCount?: number
}

const TankaLikeButton: React.FC<TankaLikeButtonProps> = ({
  tweetId,
  initialLiked = false,
  initialLikeCount = 0,
}) => {
  const [isLiked, setIsLiked] = useState(initialLiked)
  const [likeCount, setLikeCount] = useState(initialLikeCount)
  const [isLoading, setIsLoading] = useState(false)
  const [isAnimating, setIsAnimating] = useState(false)

  useEffect(() => {
    const fetchLikeInfo = async () => {
      const data = await fetchTankaLike(tweetId)
      if (data !== null) {
        setLikeCount(data.likeCount)
        setIsLiked(data.isLiked)
      }
    }
    fetchLikeInfo()
  }, [tweetId])

  const handleToggleLike = async () => {
    if (isLoading) return

    try {
      setIsLoading(true)
      setIsAnimating(true)
      const data = await postTankaLike(tweetId, !isLiked)
      if (data !== null) {
        setLikeCount(data.likeCount)
        setIsLiked(data.isLiked)
      }
    } finally {
      setIsLoading(false)
      // アニメーション終了後に状態をリセット
      setTimeout(() => {
        setIsAnimating(false)
      }, 300)
    }
  }

  return (
    <button
      onClick={handleToggleLike}
      disabled={isLoading}
      className="group relative flex items-center gap-1.5 rounded-press p-1.5 transition-all duration-300 hover:scale-105 disabled:opacity-50"
      aria-label={isLiked ? 'いいねを取り消す' : 'いいねする'}
    >
      <div className="relative">
        <Heart
          size={16}
          className={`transition-all duration-300 ${
            isLiked
              ? 'fill-like-pink text-like-pink'
              : 'fill-none group-hover:text-like-pink dark:text-slate-300 dark:group-hover:text-like-pink'
          }`}
        />
        {isAnimating && (
          <div
            className={`absolute inset-0 animate-ping rounded-full bg-like-pink/30 transition-all duration-300 ${
              isLiked ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}
      </div>
      <span
        className={`text-xs transition-all duration-300 ${
          isLiked ? 'text-like-pink' : 'dark:text-slate-400'
        }`}
      >
        {isLoading ? '...' : likeCount}
      </span>
    </button>
  )
}

export default TankaLikeButton
