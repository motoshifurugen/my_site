import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { getClientIP } from '../utils/clientIp'
import { checkRateLimit } from '../utils/rateLimit'
import { parseTweetId } from './tweetIdValidation'

export async function GET(request: NextRequest) {
  try {
    // 不正な入力はサーバー設定に関係なくクライアントの誤りなので、env チェックより先に返す
    const url = new URL(request.url)
    const rawTweetId = url.searchParams.get('tweetId')
    const tweetIdStr = parseTweetId(rawTweetId)
    if (!tweetIdStr) {
      return NextResponse.json({ error: 'tweetIdが必要です' }, { status: 400 })
    }

    // 環境変数チェック
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json(
        {
          error: 'Supabase configuration is missing',
        },
        { status: 500 },
      )
    }

    // Supabaseクライアント初期化
    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
    )

    const userIP = getClientIP(request)

    // いいね数を取得
    const { count: likeCount, error: likeCountError } = await supabase
      .from('tanka_likes')
      .select('*', { count: 'exact', head: true })
      .eq('tweet_id', tweetIdStr)

    if (likeCountError) {
      console.error('いいね数取得エラー:', likeCountError)
      return NextResponse.json(
        { error: 'いいね数の取得に失敗しました' },
        { status: 500 },
      )
    }

    // ユーザーのいいね状態を確認
    const { data: userLikeData, error: userLikeError } = await supabase
      .from('tanka_likes')
      .select('id')
      .eq('tweet_id', tweetIdStr)
      .eq('user_ip', userIP)
      .maybeSingle()

    const isLiked = !userLikeError && userLikeData !== null

    return NextResponse.json({
      tweetId: tweetIdStr,
      likeCount: likeCount || 0,
      isLiked,
    })
  } catch (error) {
    console.error('いいね取得エラー:', error)
    return NextResponse.json(
      { error: 'いいね情報の取得に失敗しました' },
      { status: 500 },
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    // 不正な入力はサーバー設定に関係なくクライアントの誤りなので、env チェックより先に返す
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json(
        { error: 'リクエストボディが不正です' },
        { status: 400 },
      )
    }

    const { tweetId: rawTweetId, liked } = (body ?? {}) as {
      tweetId?: unknown
      liked?: unknown
    }
    const tweetIdStr = parseTweetId(rawTweetId)
    if (!tweetIdStr) {
      return NextResponse.json({ error: 'tweetIdが必要です' }, { status: 400 })
    }

    if (typeof liked !== 'boolean') {
      return NextResponse.json(
        { error: 'likedパラメータが必要です' },
        { status: 400 },
      )
    }

    // 環境変数チェック。checkRateLimit も同じ環境変数を読み、未設定だと許可してしまうので、その前で止める
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json(
        {
          error: 'Supabase configuration is missing',
        },
        { status: 500 },
      )
    }

    // Supabaseクライアント初期化
    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
    )

    const userIP = getClientIP(request)

    // (IP, endpoint) 単位のレート制限。上限到達時は書込みせず 429 を返す
    const allowed = await checkRateLimit(userIP, 'tankaLikes')
    if (!allowed) {
      return NextResponse.json(
        { error: 'リクエストが多すぎます。しばらくしてから再試行してください' },
        { status: 429 },
      )
    }

    // 短歌が存在するか確認
    const { data: tankaData, error: tankaError } = await supabase
      .from('tanka')
      .select('tweet_id::text')
      .eq('tweet_id', tweetIdStr)
      .maybeSingle()

    if (tankaError) {
      console.error('短歌存在確認エラー:', tankaError)
      return NextResponse.json(
        { error: '短歌の確認に失敗しました' },
        { status: 500 },
      )
    }

    if (!tankaData) {
      return NextResponse.json(
        { error: '指定された短歌が見つかりません' },
        { status: 404 },
      )
    }

    if (liked) {
      // いいねを追加
      const { data: insertData, error: insertError } = await supabase
        .from('tanka_likes')
        .insert({
          tweet_id: tweetIdStr,
          user_ip: userIP,
        })
        .select()

      if (insertError) {
        // 重複エラーの場合は無視
        if (insertError.code !== '23505') {
          console.error('いいね追加エラー:', insertError)
          return NextResponse.json(
            { error: 'いいねの追加に失敗しました' },
            { status: 500 },
          )
        }
      }
    } else {
      // いいねを削除
      const { error: deleteError } = await supabase
        .from('tanka_likes')
        .delete()
        .eq('tweet_id', tweetIdStr)
        .eq('user_ip', userIP)

      if (deleteError) {
        console.error('いいね削除エラー:', deleteError)
        return NextResponse.json(
          { error: 'いいねの削除に失敗しました' },
          { status: 500 },
        )
      }
    }

    // 更新後のいいね数を取得
    const { count: updatedLikeCount, error: likeCountError } = await supabase
      .from('tanka_likes')
      .select('*', { count: 'exact', head: true })
      .eq('tweet_id', tweetIdStr)

    if (likeCountError) {
      console.error('いいね数取得エラー:', likeCountError)
      return NextResponse.json(
        { error: 'いいね数の取得に失敗しました' },
        { status: 500 },
      )
    }

    return NextResponse.json({
      tweetId: tweetIdStr,
      likeCount: updatedLikeCount || 0,
      isLiked: liked,
    })
  } catch (error) {
    console.error('いいね更新エラー:', error)
    return NextResponse.json(
      { error: 'いいねの更新に失敗しました' },
      { status: 500 },
    )
  }
}
