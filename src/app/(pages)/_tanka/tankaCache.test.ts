// Issue #397: 短歌ページの page.tsx から tankaCache.ts へ移したキャッシュの動きを固定する。
//
// - 入れた値は5分のあいだ読める。5分ちょうどは期限内、1ミリ秒でも過ぎたら期限切れ
// - 期限切れの項目は、読んだときと clearExpiredCache を呼んだときに消える
// - 時刻を省いたら、呼んだときの Date.now() を使う
//
// 項目が消えたことは、期限内の時刻で読み直して null になることで確かめる。
// 期限後の時刻で読むと、項目が残っていても null が返り、区別できない。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import type { TankaResponse } from '@/types/tanka'
import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import {
  clearCache,
  clearExpiredCache,
  getCacheKey,
  getFromCache,
  setCache,
} from './tankaCache'

const LIMIT = 12
const NOW = Date.UTC(2026, 0, 1)
const FIVE_MINUTES = 5 * 60 * 1000
const LAST_VALID_TIME = NOW + FIVE_MINUTES
const FIRST_EXPIRED_TIME = LAST_VALID_TIME + 1

const createResponse = (currentPage: number): TankaResponse => ({
  tanka: [
    {
      id: `tanka-of-page-${currentPage}`,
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

const KEY = getCacheKey(1, LIMIT)
const OTHER_KEY = getCacheKey(2, LIMIT)

beforeEach(() => {
  clearCache()
})

test('getCacheKey: ページと件数から tanka-<page>-<limit> を作る', () => {
  // Given/When
  const key = getCacheKey(2, 12)
  // Then
  assert.equal(key, 'tanka-2-12')
})

const VALID_TIMES = [
  { label: '入れた時刻', time: NOW },
  { label: '期限の1ミリ秒前', time: LAST_VALID_TIME - 1 },
  { label: '期限ちょうど', time: LAST_VALID_TIME },
]

for (const { label, time } of VALID_TIMES) {
  test(`getFromCache: ${label}なら、入れた値を読める`, () => {
    // Given
    setCache(KEY, createResponse(1), NOW)
    // When
    const data = getFromCache(KEY, time)
    // Then
    assert.deepEqual(data, createResponse(1))
  })
}

test('getFromCache: 期限を1ミリ秒過ぎたら null を返す', () => {
  // Given
  setCache(KEY, createResponse(1), NOW)
  // When
  const data = getFromCache(KEY, FIRST_EXPIRED_TIME)
  // Then
  assert.equal(data, null)
})

test('getFromCache: 期限を過ぎて読んだ項目を消す', () => {
  // Given
  setCache(KEY, createResponse(1), NOW)
  // When
  getFromCache(KEY, FIRST_EXPIRED_TIME)
  // Then
  assert.equal(getFromCache(KEY, NOW), null)
})

test('getFromCache: 期限切れの項目を読んでも、ほかのキーの項目は消さない', () => {
  // Given
  setCache(KEY, createResponse(1), NOW)
  setCache(OTHER_KEY, createResponse(2), NOW)
  // When
  getFromCache(KEY, FIRST_EXPIRED_TIME)
  // Then
  assert.deepEqual(getFromCache(OTHER_KEY, NOW), createResponse(2))
})

test('getFromCache: 期限ちょうどに読んだ項目は消さない', () => {
  // Given
  setCache(KEY, createResponse(1), NOW)
  // When
  getFromCache(KEY, LAST_VALID_TIME)
  // Then
  assert.deepEqual(getFromCache(KEY, NOW), createResponse(1))
})

test('getFromCache: 読んでも期限は延びない', () => {
  // Given
  setCache(KEY, createResponse(1), NOW)
  // When
  getFromCache(KEY, LAST_VALID_TIME)
  // Then
  assert.equal(getFromCache(KEY, FIRST_EXPIRED_TIME), null)
})

test('getFromCache: 何も入れていなければ null を返す', () => {
  // Given/When
  const data = getFromCache(KEY, NOW)
  // Then
  assert.equal(data, null)
})

test('getFromCache: 別のキーにだけ値があるなら null を返す', () => {
  // Given
  setCache(OTHER_KEY, createResponse(2), NOW)
  // When
  const data = getFromCache(KEY, NOW)
  // Then
  assert.equal(data, null)
})

test('setCache: キーごとに別の値を持つ', () => {
  // Given/When
  setCache(KEY, createResponse(1), NOW)
  setCache(OTHER_KEY, createResponse(2), NOW)
  // Then
  assert.deepEqual(
    [getFromCache(KEY, NOW), getFromCache(OTHER_KEY, NOW)],
    [createResponse(1), createResponse(2)],
  )
})

test('setCache: 同じキーに入れ直すと、あとの値に置き換わる', () => {
  // Given
  setCache(KEY, createResponse(1), NOW)
  // When
  setCache(KEY, createResponse(3), NOW)
  // Then
  assert.deepEqual(getFromCache(KEY, NOW), createResponse(3))
})

test('setCache: 同じキーに入れ直すと、期限も入れ直した時刻から数える', () => {
  // Given
  setCache(KEY, createResponse(1), NOW)
  // When
  setCache(KEY, createResponse(1), NOW + 1)
  // Then: 初めに入れた値の期限を過ぎていても読める
  assert.deepEqual(getFromCache(KEY, FIRST_EXPIRED_TIME), createResponse(1))
})

test('clearCache: 入れてあったどのキーも null になる', () => {
  // Given
  const keys = [KEY, OTHER_KEY, getCacheKey(1, LIMIT + 1)]
  keys.forEach((key, index) => setCache(key, createResponse(index + 1), NOW))
  // When
  clearCache()
  // Then
  assert.deepEqual(
    keys.map((key) => getFromCache(key, NOW)),
    [null, null, null],
  )
})

test('clearCache: 消したあとに入れた値は読める', () => {
  // Given
  setCache(KEY, createResponse(1), NOW)
  clearCache()
  // When
  setCache(KEY, createResponse(2), NOW)
  // Then
  assert.deepEqual(getFromCache(KEY, NOW), createResponse(2))
})

test('clearExpiredCache: 期限を1ミリ秒過ぎた項目を消す', () => {
  // Given
  setCache(KEY, createResponse(1), NOW)
  // When
  clearExpiredCache(FIRST_EXPIRED_TIME)
  // Then
  assert.equal(getFromCache(KEY, NOW), null)
})

test('clearExpiredCache: 期限ちょうどの項目を残す', () => {
  // Given
  setCache(KEY, createResponse(1), NOW)
  // When
  clearExpiredCache(LAST_VALID_TIME)
  // Then
  assert.deepEqual(getFromCache(KEY, NOW), createResponse(1))
})

test('clearExpiredCache: 期限切れと期限内が混ざっていれば、期限切れだけを消す', () => {
  // Given: 1 と 3 は NOW に、2 は1ミリ秒あとに入れる
  const lastKey = getCacheKey(3, LIMIT)
  setCache(KEY, createResponse(1), NOW)
  setCache(OTHER_KEY, createResponse(2), NOW + 1)
  setCache(lastKey, createResponse(3), NOW)
  // When
  clearExpiredCache(FIRST_EXPIRED_TIME)
  // Then
  assert.deepEqual(
    [KEY, OTHER_KEY, lastKey].map((key) => getFromCache(key, NOW)),
    [null, createResponse(2), null],
  )
})

// 時刻を省いた呼び出し。NOW は実際の現在時刻と離れているので、
// 固定した Date.now() 以外の時刻を使うと、どちらかの境界で結果が変わる。

test('getFromCache: 時刻を省くと、Date.now() が期限ちょうどなら読める', (t) => {
  // Given
  setCache(KEY, createResponse(1), NOW)
  t.mock.method(Date, 'now', () => LAST_VALID_TIME)
  // When
  const data = getFromCache(KEY)
  // Then
  assert.deepEqual(data, createResponse(1))
})

test('getFromCache: 時刻を省くと、Date.now() が期限を過ぎていれば null を返す', (t) => {
  // Given
  setCache(KEY, createResponse(1), NOW)
  t.mock.method(Date, 'now', () => FIRST_EXPIRED_TIME)
  // When
  const data = getFromCache(KEY)
  // Then
  assert.equal(data, null)
})

test('setCache: 時刻を省くと、Date.now() から5分ちょうどまで読める', (t) => {
  // Given
  t.mock.method(Date, 'now', () => NOW)
  // When
  setCache(KEY, createResponse(1))
  // Then
  assert.deepEqual(getFromCache(KEY, LAST_VALID_TIME), createResponse(1))
})

test('setCache: 時刻を省くと、Date.now() から5分を過ぎたら null になる', (t) => {
  // Given
  t.mock.method(Date, 'now', () => NOW)
  // When
  setCache(KEY, createResponse(1))
  // Then
  assert.equal(getFromCache(KEY, FIRST_EXPIRED_TIME), null)
})

test('clearExpiredCache: 時刻を省くと、Date.now() が期限ちょうどの項目を残す', (t) => {
  // Given
  setCache(KEY, createResponse(1), NOW)
  t.mock.method(Date, 'now', () => LAST_VALID_TIME)
  // When
  clearExpiredCache()
  // Then
  assert.deepEqual(getFromCache(KEY, NOW), createResponse(1))
})

test('clearExpiredCache: 時刻を省くと、Date.now() が期限を過ぎた項目を消す', (t) => {
  // Given
  setCache(KEY, createResponse(1), NOW)
  t.mock.method(Date, 'now', () => FIRST_EXPIRED_TIME)
  // When
  clearExpiredCache()
  // Then
  assert.equal(getFromCache(KEY, NOW), null)
})
