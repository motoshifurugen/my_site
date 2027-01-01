// toLastModified（sitemap の記事の lastModified を frontmatter の date から決める関数）の
// 単体テスト（Issue #659）。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toLastModified } from './sitemapLastModified'

// 正しい日付から作る ISO 文字列と区別できる値にする
const fallback = '2026-01-01T00:00:00.000Z'

test('toLastModified: 読める日付は ISO 形式にした値を返す', () => {
  // Given
  const date = '2025-01-13'
  // When
  const result = toLastModified(date, fallback)
  // Then
  assert.equal(result, '2025-01-13T00:00:00.000Z')
})

test('toLastModified: 空文字の date は fallback を返す', () => {
  // Given
  const date = ''
  // When
  const result = toLastModified(date, fallback)
  // Then
  assert.equal(result, fallback)
})

test('toLastModified: date が undefined なら fallback を返す', () => {
  // Given
  const date = undefined
  // When
  const result = toLastModified(date, fallback)
  // Then
  assert.equal(result, fallback)
})

test('toLastModified: 日付として読めない date は例外を投げずに fallback を返す', () => {
  // Given: new Date(date).toISOString() が RangeError を投げる値
  const date = '2025-13-45'
  // When
  const result = toLastModified(date, fallback)
  // Then
  assert.equal(result, fallback)
})
