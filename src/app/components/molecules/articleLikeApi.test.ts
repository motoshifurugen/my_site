// LikeButton の取得と送信 fetchArticleLikeCount / postArticleLike（Issue #642）の単体テスト。
// DOM のテストライブラリが無いため、ボタンではなく取り出した関数を globalThis.fetch の差し替えで確かめる。
// GET の null はボタンが「いいね数を変えない」こと、POST の null は「localStorage を元に戻し、
// いいね状態を変えない」ことに対応する。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchArticleLikeCount, postArticleLike } from './articleLikeApi'

const API_URL = 'https://api.example.test'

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
  const originalApiUrl = process.env.NEXT_PUBLIC_API_URL
  process.env.NEXT_PUBLIC_API_URL = API_URL
  const { calls } = stubFetch(respond)
  try {
    await body(calls)
  } finally {
    globalThis.fetch = originalFetch
    if (originalApiUrl === undefined) {
      delete process.env.NEXT_PUBLIC_API_URL
    } else {
      process.env.NEXT_PUBLIC_API_URL = originalApiUrl
    }
  }
}

// /api/likes の GET は { articleId, likeCount, issueNumber }、POST はそれに liked を加えた形を返す
// （src/app/api/likes/route.tsx）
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

const unreadableOkResponse = (): Promise<Response> =>
  Promise.resolve(new Response('not json', { status: 200 }))

test('fetchArticleLikeCount: NEXT_PUBLIC_API_URL 起点の /likes?articleId= に 1 回だけ GET する', async () => {
  // Given
  await withStubs(
    () =>
      okResponse({ articleId: 'hello-world', likeCount: 3, issueNumber: 1 }),
    async (calls) => {
      // When
      await fetchArticleLikeCount('hello-world')
      // Then
      assert.deepEqual(
        calls.map((call) => call.url),
        [`${API_URL}/likes?articleId=hello-world`],
      )
    },
  )
})

test('fetchArticleLikeCount: method は GET（fetch の既定値か明示の GET）', async () => {
  // Given
  await withStubs(
    () =>
      okResponse({ articleId: 'hello-world', likeCount: 3, issueNumber: 1 }),
    async (calls) => {
      // When
      await fetchArticleLikeCount('hello-world')
      // Then: method を省いた fetch は GET を送る
      assert.equal(calls[0]?.init?.method ?? 'GET', 'GET')
    },
  )
})

test('fetchArticleLikeCount: 応答が ok なら likeCount を返す', async () => {
  // Given
  await withStubs(
    () =>
      okResponse({ articleId: 'hello-world', likeCount: 3, issueNumber: 1 }),
    async () => {
      // When
      const result = await fetchArticleLikeCount('hello-world')
      // Then
      assert.equal(result, 3)
    },
  )
})

test('fetchArticleLikeCount: 応答が ok なら likeCount が 0 でも 0 を返す', async () => {
  // Given
  await withStubs(
    () =>
      okResponse({ articleId: 'hello-world', likeCount: 0, issueNumber: 1 }),
    async () => {
      // When
      const result = await fetchArticleLikeCount('hello-world')
      // Then
      assert.equal(result, 0)
    },
  )
})

test('fetchArticleLikeCount: 応答が ok でなければ null を返す（いいね数を変えない）', async (t) => {
  // Given
  t.mock.method(console, 'error', () => {})
  await withStubs(serverErrorResponse, async () => {
    // When
    const result = await fetchArticleLikeCount('hello-world')
    // Then
    assert.equal(result, null)
  })
})

test('fetchArticleLikeCount: fetch が reject しても例外を外へ漏らさず null を返す', async (t) => {
  // Given
  t.mock.method(console, 'error', () => {})
  await withStubs(networkError, async () => {
    // When
    const pending = fetchArticleLikeCount('hello-world')
    // Then
    await assert.doesNotReject(pending)
    assert.equal(await pending, null)
  })
})

test('fetchArticleLikeCount: 応答が ok でも JSON として読めなければ例外を外へ漏らさず null を返す', async (t) => {
  // Given
  t.mock.method(console, 'error', () => {})
  await withStubs(unreadableOkResponse, async () => {
    // When
    const pending = fetchArticleLikeCount('hello-world')
    // Then
    await assert.doesNotReject(pending)
    assert.equal(await pending, null)
  })
})

test('postArticleLike: NEXT_PUBLIC_API_URL 起点の /likes に 1 回だけ送る', async () => {
  // Given
  await withStubs(
    () =>
      okResponse({
        articleId: 'hello-world',
        likeCount: 5,
        issueNumber: 1,
        liked: true,
      }),
    async (calls) => {
      // When
      await postArticleLike('hello-world', true)
      // Then
      assert.deepEqual(
        calls.map((call) => call.url),
        [`${API_URL}/likes`],
      )
    },
  )
})

test('postArticleLike: method は POST', async () => {
  // Given
  await withStubs(
    () =>
      okResponse({
        articleId: 'hello-world',
        likeCount: 5,
        issueNumber: 1,
        liked: true,
      }),
    async (calls) => {
      // When
      await postArticleLike('hello-world', true)
      // Then
      assert.equal(calls[0]?.init?.method, 'POST')
    },
  )
})

test('postArticleLike: Content-Type に application/json を付ける', async () => {
  // Given
  await withStubs(
    () =>
      okResponse({
        articleId: 'hello-world',
        likeCount: 5,
        issueNumber: 1,
        liked: true,
      }),
    async (calls) => {
      // When
      await postArticleLike('hello-world', true)
      // Then
      assert.equal(
        new Headers(calls[0]?.init?.headers).get('Content-Type'),
        'application/json',
      )
    },
  )
})

test('postArticleLike: body は渡した articleId と liked の JSON', async () => {
  // Given
  await withStubs(
    () =>
      okResponse({
        articleId: 'hello-world',
        likeCount: 4,
        issueNumber: 1,
        liked: false,
      }),
    async (calls) => {
      // When
      await postArticleLike('hello-world', true)
      await postArticleLike('another-post', false)
      // Then
      assert.deepEqual(
        calls.map((call) => JSON.parse(String(call.init?.body))),
        [
          { articleId: 'hello-world', liked: true },
          { articleId: 'another-post', liked: false },
        ],
      )
    },
  )
})

test('postArticleLike: 応答が ok なら likeCount を返す', async () => {
  // Given
  await withStubs(
    () =>
      okResponse({
        articleId: 'hello-world',
        likeCount: 5,
        issueNumber: 1,
        liked: true,
      }),
    async () => {
      // When
      const result = await postArticleLike('hello-world', true)
      // Then
      assert.equal(result, 5)
    },
  )
})

test('postArticleLike: 応答が ok なら likeCount が 0 でも 0 を返す', async () => {
  // Given
  await withStubs(
    () =>
      okResponse({
        articleId: 'hello-world',
        likeCount: 0,
        issueNumber: 1,
        liked: false,
      }),
    async () => {
      // When
      const result = await postArticleLike('hello-world', false)
      // Then
      assert.equal(result, 0)
    },
  )
})

test('postArticleLike: 応答が ok でなければ null を返す（localStorage を戻し、いいね状態を変えない）', async (t) => {
  // Given
  t.mock.method(console, 'error', () => {})
  await withStubs(serverErrorResponse, async () => {
    // When
    const result = await postArticleLike('hello-world', true)
    // Then
    assert.equal(result, null)
  })
})

test('postArticleLike: fetch が reject しても例外を外へ漏らさず null を返す', async (t) => {
  // Given
  t.mock.method(console, 'error', () => {})
  await withStubs(networkError, async () => {
    // When
    const pending = postArticleLike('hello-world', true)
    // Then
    await assert.doesNotReject(pending)
    assert.equal(await pending, null)
  })
})

test('postArticleLike: 応答が ok でも JSON として読めなければ例外を外へ漏らさず null を返す', async (t) => {
  // Given
  t.mock.method(console, 'error', () => {})
  await withStubs(unreadableOkResponse, async () => {
    // When
    const pending = postArticleLike('hello-world', true)
    // Then
    await assert.doesNotReject(pending)
    assert.equal(await pending, null)
  })
})
