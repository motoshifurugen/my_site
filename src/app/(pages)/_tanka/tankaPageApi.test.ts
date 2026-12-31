// 短歌ページの取得 loadTankaPage（Issue #653）の単体テスト。
// page.tsx から取り出した関数を、globalThis.fetch の差し替えと tankaCache の読み書きで確かめる。
//
// - キャッシュにあるページは fetch を呼ばずに、キャッシュの値を返す
// - キャッシュに無いときは `${BASE_PATH}/api/tanka?page=<page>&limit=12` を1回 fetch し、返した値をキャッシュに入れる
// - 応答が ok でないときは例外を投げ、キャッシュには何も入れない
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import { BASE_PATH } from '@/config/basePath'
import type { TankaResponse } from '@/types/tanka'
import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { clearCache, getCacheKey, getFromCache, setCache } from './tankaCache'
import { loadTankaPage } from './tankaPageApi'

const LIMIT = 12
const PAGE = 2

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

const createResponse = (id: string, currentPage: number): TankaResponse => ({
  tanka: [
    {
      id,
      tanka: '春の夜の\n夢ばかりなる',
      originalText: '春の夜の夢ばかりなる',
      createdAt: '2026-01-01T00:00:00Z',
      extractedAt: '2026-01-01T00:00:00Z',
      tags: [],
    },
  ],
  pagination: {
    currentPage,
    totalItems: 36,
    totalPages: 3,
    hasNext: currentPage < 3,
    hasPrev: currentPage > 1,
  },
})

// /api/tanka の GET は { tanka, pagination } を返す（src/app/api/tanka/route.tsx）
const okResponse = (body: TankaResponse): Promise<Response> =>
  Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))

const serverErrorResponse = (): Promise<Response> =>
  Promise.resolve(
    new Response(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
    }),
  )

const PAGE_KEY = getCacheKey(PAGE, LIMIT)

beforeEach(() => {
  clearCache()
})

test('loadTankaPage: キャッシュにあるページは fetch を呼ばずに、キャッシュの値を返す', async () => {
  // Given
  const cached = createResponse('from-cache', PAGE)
  setCache(PAGE_KEY, cached)
  await withStubs(
    () => okResponse(createResponse('from-fetch', PAGE)),
    async (calls) => {
      // When
      const data = await loadTankaPage(PAGE)
      // Then
      assert.equal(calls.length, 0)
      assert.deepEqual(data, cached)
    },
  )
})

test('loadTankaPage: キャッシュに無いときは BASE_PATH 起点の /api/tanka?page=<page>&limit=12 を1回 fetch する', async () => {
  // Given
  await withStubs(
    () => okResponse(createResponse('from-fetch', PAGE)),
    async (calls) => {
      // When
      await loadTankaPage(PAGE)
      // Then
      assert.deepEqual(
        calls.map((call) => call.url),
        [`${BASE_PATH}/api/tanka?page=${PAGE}&limit=${LIMIT}`],
      )
    },
  )
})

test('loadTankaPage: キャッシュに無いときは、取得した値を返し、キャッシュに入れる', async () => {
  // Given
  const fetched = createResponse('from-fetch', PAGE)
  await withStubs(
    () => okResponse(fetched),
    async () => {
      // When
      const data = await loadTankaPage(PAGE)
      // Then
      assert.deepEqual(data, fetched)
      assert.deepEqual(getFromCache(PAGE_KEY), fetched)
    },
  )
})

test('loadTankaPage: 応答が ok でないときは例外を投げ、キャッシュには何も入れない', async () => {
  // Given
  await withStubs(serverErrorResponse, async () => {
    // When/Then
    await assert.rejects(() => loadTankaPage(PAGE), {
      message: '短歌データの取得に失敗しました',
    })
    assert.equal(getFromCache(PAGE_KEY), null)
  })
})
