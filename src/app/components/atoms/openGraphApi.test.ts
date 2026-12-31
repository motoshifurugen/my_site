// 埋め込みリンクの OG データ取得 fetchOpenGraphData（Issue #651）の単体テスト。
// DOM のテストライブラリが無いため、OpenGraphFetcher ではなく取り出した関数を globalThis.fetch の差し替えで確かめる。
// null は EmbedArticle が OG データ無しとして表示することに対応する。/api/og-fetch が失敗時に返す
// { error } を OpenGraphData として渡さないことを確かめる。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchOpenGraphData } from './openGraphApi'

const API_URL = 'https://api.example.test'

// 値の中の ? と & が要求側のクエリを分割しないことを確かめるための url
const URL_WITH_QUERY = 'https://example.com/page?a=1&b=2'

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

// /api/og-fetch は成功時に extractOpenGraph の6項目を返し、失敗時は 400・429・500 で { error } を返す
// （src/app/api/og-fetch/route.tsx）
const ogBody = {
  ogTitle: 'Example Title',
  ogDescription: 'Example description',
  ogImage: [{ url: 'https://example.com/image.png' }],
  ogUrl: 'https://example.com/page',
  requestUrl: URL_WITH_QUERY,
  favicon: 'https://example.com/favicon.ico',
}

const okResponse = (): Promise<Response> =>
  Promise.resolve(new Response(JSON.stringify(ogBody), { status: 200 }))

const errorResponse =
  (status: number, error: string) => (): Promise<Response> =>
    Promise.resolve(new Response(JSON.stringify({ error }), { status }))

const networkError = (): Promise<Response> =>
  Promise.reject(new TypeError('Failed to fetch'))

const unreadableOkResponse = (): Promise<Response> =>
  Promise.resolve(new Response('not json', { status: 200 }))

test('fetchOpenGraphData: NEXT_PUBLIC_API_URL 起点の /og-fetch?url= に encode した url を付けて 1 回だけ GET する', async () => {
  // Given
  await withStubs(okResponse, async (calls) => {
    // When
    await fetchOpenGraphData(URL_WITH_QUERY)
    // Then
    assert.deepEqual(
      calls.map((call) => call.url),
      [
        `${API_URL}/og-fetch?url=https%3A%2F%2Fexample.com%2Fpage%3Fa%3D1%26b%3D2`,
      ],
    )
  })
})

test('fetchOpenGraphData: url の ? と & は要求側のクエリを分割せず、url パラメータ 1 つの値になる', async () => {
  // Given
  await withStubs(okResponse, async (calls) => {
    // When
    await fetchOpenGraphData(URL_WITH_QUERY)
    // Then
    assert.equal(calls.length, 1)
    const searchParams = new URL(calls[0].url).searchParams
    assert.deepEqual([...searchParams.keys()], ['url'])
    assert.equal(searchParams.get('url'), URL_WITH_QUERY)
  })
})

test('fetchOpenGraphData: method は GET（fetch の既定値か明示の GET）', async () => {
  // Given
  await withStubs(okResponse, async (calls) => {
    // When
    await fetchOpenGraphData(URL_WITH_QUERY)
    // Then: method を省いた fetch は GET を送る
    assert.equal(calls[0]?.init?.method ?? 'GET', 'GET')
  })
})

test('fetchOpenGraphData: 応答が ok なら OG の項目をそのまま返す', async () => {
  // Given
  await withStubs(okResponse, async () => {
    // When
    const result = await fetchOpenGraphData(URL_WITH_QUERY)
    // Then
    assert.deepEqual(result, ogBody)
  })
})

test('fetchOpenGraphData: 400 で { error } が返ると null を返す', async (t) => {
  // Given
  t.mock.method(console, 'error', () => {})
  await withStubs(errorResponse(400, 'Invalid URL'), async () => {
    // When
    const result = await fetchOpenGraphData(URL_WITH_QUERY)
    // Then
    assert.equal(result, null)
  })
})

test('fetchOpenGraphData: 429 で { error } が返ると null を返す', async (t) => {
  // Given
  t.mock.method(console, 'error', () => {})
  await withStubs(
    errorResponse(
      429,
      'リクエストが多すぎます。しばらくしてから再試行してください',
    ),
    async () => {
      // When
      const result = await fetchOpenGraphData(URL_WITH_QUERY)
      // Then
      assert.equal(result, null)
    },
  )
})

test('fetchOpenGraphData: 500 で { error } が返ると null を返す', async (t) => {
  // Given
  t.mock.method(console, 'error', () => {})
  await withStubs(
    errorResponse(500, 'Failed to fetch Open Graph data'),
    async () => {
      // When
      const result = await fetchOpenGraphData(URL_WITH_QUERY)
      // Then
      assert.equal(result, null)
    },
  )
})

test('fetchOpenGraphData: fetch が reject しても例外を外へ漏らさず、console.error に書いて null を返す', async (t) => {
  // Given
  const consoleError = t.mock.method(console, 'error', () => {})
  await withStubs(networkError, async () => {
    // When
    const pending = fetchOpenGraphData(URL_WITH_QUERY)
    // Then
    await assert.doesNotReject(pending)
    assert.equal(await pending, null)
    assert.equal(consoleError.mock.callCount(), 1)
  })
})

test('fetchOpenGraphData: 応答が ok でも JSON として読めなければ例外を外へ漏らさず、console.error に書いて null を返す', async (t) => {
  // Given
  const consoleError = t.mock.method(console, 'error', () => {})
  await withStubs(unreadableOkResponse, async () => {
    // When
    const pending = fetchOpenGraphData(URL_WITH_QUERY)
    // Then
    await assert.doesNotReject(pending)
    assert.equal(await pending, null)
    assert.equal(consoleError.mock.callCount(), 1)
  })
})
