// TankaLikeButton の取得と送信 fetchTankaLike / postTankaLike（Issue #641）の単体テスト。
// DOM のテストライブラリが無いため、ボタンではなく取り出した関数を globalThis.fetch の差し替えで確かめる。
// null を返すことが、ボタンが「いいね数といいね状態を変えない」ことに対応する。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import { BASE_PATH } from '@/config/basePath'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchTankaLike, postTankaLike } from './tankaLikeApi'

type Call = { url: string; init?: RequestInit }

const stubFetch = (respond: () => Promise<Response>): { calls: Call[] } => {
  const calls: Call[] = []
  globalThis.fetch = ((input: string, init?: RequestInit) => {
    calls.push({ url: input, init })
    return respond()
  }) as typeof fetch
  return { calls }
}

const withStubs = async (
  respond: () => Promise<Response>,
  body: (calls: Call[]) => Promise<void>,
): Promise<void> => {
  const originalFetch = globalThis.fetch
  const { calls } = stubFetch(respond)
  try {
    await body(calls)
  } finally {
    globalThis.fetch = originalFetch
  }
}

// /api/tanka-likes の GET・POST は { tweetId, likeCount, isLiked } を返す（src/app/api/tanka-likes/route.tsx）
const okResponse = (body: unknown): Promise<Response> =>
  Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))

const serverErrorResponse = (): Promise<Response> =>
  Promise.resolve(
    new Response(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
    }),
  )

const networkError = (): Promise<Response> =>
  Promise.reject(new TypeError('Failed to fetch'))

test('fetchTankaLike: BASE_PATH 起点の /api/tanka-likes?tweetId= に 1 回だけ GET する', async () => {
  // Given
  await withStubs(
    () => okResponse({ tweetId: '123', likeCount: 4, isLiked: true }),
    async (calls) => {
      // When
      await fetchTankaLike('123')
      // Then
      assert.deepEqual(
        calls.map((call) => call.url),
        [`${BASE_PATH}/api/tanka-likes?tweetId=123`],
      )
    },
  )
})

test('fetchTankaLike: 応答が ok なら likeCount と isLiked だけを返す', async () => {
  // Given
  await withStubs(
    () => okResponse({ tweetId: '123', likeCount: 4, isLiked: true }),
    async () => {
      // When
      const result = await fetchTankaLike('123')
      // Then
      assert.deepEqual(result, { likeCount: 4, isLiked: true })
    },
  )
})

test('fetchTankaLike: 応答が ok でなければ null を返す（状態を変えない）', async () => {
  // Given
  await withStubs(serverErrorResponse, async () => {
    // When
    const result = await fetchTankaLike('123')
    // Then
    assert.equal(result, null)
  })
})

test('fetchTankaLike: fetch が reject しても例外を外へ漏らさず null を返し、取得失敗のログを出す', async (t) => {
  // Given
  const consoleError = t.mock.method(console, 'error', () => {})
  await withStubs(networkError, async () => {
    // When
    const pending = fetchTankaLike('123')
    // Then
    await assert.doesNotReject(pending)
    assert.equal(await pending, null)
    assert.deepEqual(
      consoleError.mock.calls.map((call) => call.arguments[0]),
      ['いいね情報の取得に失敗しました:'],
    )
  })
})

test('postTankaLike: BASE_PATH 起点の /api/tanka-likes に 1 回だけ送る', async () => {
  // Given
  await withStubs(
    () => okResponse({ tweetId: '123', likeCount: 5, isLiked: true }),
    async (calls) => {
      // When
      await postTankaLike('123', true)
      // Then
      assert.deepEqual(
        calls.map((call) => call.url),
        [`${BASE_PATH}/api/tanka-likes`],
      )
    },
  )
})

test('postTankaLike: method は POST', async () => {
  // Given
  await withStubs(
    () => okResponse({ tweetId: '123', likeCount: 5, isLiked: true }),
    async (calls) => {
      // When
      await postTankaLike('123', true)
      // Then
      assert.equal(calls[0]?.init?.method, 'POST')
    },
  )
})

test('postTankaLike: Content-Type に application/json を付ける', async () => {
  // Given
  await withStubs(
    () => okResponse({ tweetId: '123', likeCount: 5, isLiked: true }),
    async (calls) => {
      // When
      await postTankaLike('123', true)
      // Then
      assert.equal(
        new Headers(calls[0]?.init?.headers).get('Content-Type'),
        'application/json',
      )
    },
  )
})

test('postTankaLike: body は渡した tweetId と liked の JSON', async () => {
  // Given
  await withStubs(
    () => okResponse({ tweetId: '123', likeCount: 3, isLiked: false }),
    async (calls) => {
      // When
      await postTankaLike('123', true)
      await postTankaLike('456', false)
      // Then
      assert.deepEqual(
        calls.map((call) => JSON.parse(String(call.init?.body))),
        [
          { tweetId: '123', liked: true },
          { tweetId: '456', liked: false },
        ],
      )
    },
  )
})

test('postTankaLike: 応答が ok なら likeCount と isLiked だけを返す', async () => {
  // Given
  await withStubs(
    () => okResponse({ tweetId: '123', likeCount: 5, isLiked: true }),
    async () => {
      // When
      const result = await postTankaLike('123', true)
      // Then
      assert.deepEqual(result, { likeCount: 5, isLiked: true })
    },
  )
})

test('postTankaLike: 応答が ok でなければ null を返し、更新失敗のログを出す', async (t) => {
  // Given
  const consoleError = t.mock.method(console, 'error', () => {})
  await withStubs(serverErrorResponse, async () => {
    // When
    const result = await postTankaLike('123', true)
    // Then
    assert.equal(result, null)
    assert.deepEqual(
      consoleError.mock.calls.map((call) => call.arguments[0]),
      ['いいねの更新に失敗しました:'],
    )
  })
})

test('postTankaLike: fetch が reject しても例外を外へ漏らさず null を返し、更新失敗のログを出す', async (t) => {
  // Given
  const consoleError = t.mock.method(console, 'error', () => {})
  await withStubs(networkError, async () => {
    // When
    const pending = postTankaLike('123', true)
    // Then
    await assert.doesNotReject(pending)
    assert.equal(await pending, null)
    assert.deepEqual(
      consoleError.mock.calls.map((call) => call.arguments[0]),
      ['いいねの更新に失敗しました:'],
    )
  })
})
