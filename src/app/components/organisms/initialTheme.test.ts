// ThemeSwitch の初期テーマ判定（Issue #507 / TDD 先行）を受け持つ純粋関数の契約を固定する単体テスト。
//
// resolveInitialDark(stored, systemPrefersDark) はダークで始めるかを返す:
//   - 保存値が 'dark' ならダーク
//   - 保存値が無い（null）ときだけ OS の設定に従う
//   - それ以外（'light' や想定外の値）はライト
// stored は localStorage.getItem('theme') の戻り値、systemPrefersDark は
// matchMedia('(prefers-color-scheme: dark)').matches を受け取る想定。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は initialTheme.ts が無いため import エラーで RED、実装後に GREEN。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveInitialDark } from './initialTheme'

// --- 保存値が 'dark' ---

test("resolveInitialDark: 保存値が 'dark' なら OS がライトでもダーク", () => {
  // Given
  const stored = 'dark'
  const systemPrefersDark = false
  // When
  const isDark = resolveInitialDark(stored, systemPrefersDark)
  // Then
  assert.equal(isDark, true)
})

test("resolveInitialDark: 保存値が 'dark' で OS もダークならダーク", () => {
  // Given
  const stored = 'dark'
  const systemPrefersDark = true
  // When
  const isDark = resolveInitialDark(stored, systemPrefersDark)
  // Then
  assert.equal(isDark, true)
})

// --- 保存値が無い ---

test('resolveInitialDark: 保存値が無く OS がダークならダーク', () => {
  // Given
  const stored = null
  const systemPrefersDark = true
  // When
  const isDark = resolveInitialDark(stored, systemPrefersDark)
  // Then
  assert.equal(isDark, true)
})

test('resolveInitialDark: 保存値が無く OS がライトならライト', () => {
  // Given
  const stored = null
  const systemPrefersDark = false
  // When
  const isDark = resolveInitialDark(stored, systemPrefersDark)
  // Then
  assert.equal(isDark, false)
})

// --- 保存値が 'light' ---

test("resolveInitialDark: 保存値が 'light' で OS がライトならライト", () => {
  // Given
  const stored = 'light'
  const systemPrefersDark = false
  // When
  const isDark = resolveInitialDark(stored, systemPrefersDark)
  // Then
  assert.equal(isDark, false)
})

test("resolveInitialDark: 保存値が 'light' なら OS がダークでもライト", () => {
  // Given
  const stored = 'light'
  const systemPrefersDark = true
  // When
  const isDark = resolveInitialDark(stored, systemPrefersDark)
  // Then
  assert.equal(isDark, false)
})

// --- 保存値が想定外 ---

test('resolveInitialDark: 保存値が想定外の文字列なら OS がダークでもライト', () => {
  // Given
  const stored = 'blue'
  const systemPrefersDark = true
  // When
  const isDark = resolveInitialDark(stored, systemPrefersDark)
  // Then
  assert.equal(isDark, false)
})

// 空文字はキーがある状態なので、OS の設定には従わない
test('resolveInitialDark: 保存値が空文字なら OS がダークでもライト', () => {
  // Given
  const stored = ''
  const systemPrefersDark = true
  // When
  const isDark = resolveInitialDark(stored, systemPrefersDark)
  // Then
  assert.equal(isDark, false)
})

// 比較は大文字小文字を区別する。いまの判定（=== 'dark'）と同じ
test("resolveInitialDark: 保存値が 'Dark' ならライト", () => {
  // Given
  const stored = 'Dark'
  const systemPrefersDark = true
  // When
  const isDark = resolveInitialDark(stored, systemPrefersDark)
  // Then
  assert.equal(isDark, false)
})
