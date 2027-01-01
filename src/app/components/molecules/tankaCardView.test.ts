// tankaCardView（TankaCard が短歌の行・タグのまとまり・category の表示名・日付の表示を決める関数）の
// 単体テスト（Issue #396、#658）。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import type { TankaTag } from '@/types/tanka'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  formatTankaDate,
  getCategoryDisplayName,
  groupTagsByCategory,
  splitTankaLines,
} from './tankaCardView'

const createTag = (overrides: Partial<TankaTag>): TankaTag => ({
  id: 1,
  name: '桜',
  slug: 'sakura',
  category: 'kigo',
  score: 1,
  assignedBy: 'test',
  assignedAt: '2026-01-01T00:00:00Z',
  ...overrides,
})

test('splitTankaLines: 複数行の短歌を、書かれた順の行に分ける', () => {
  // Given
  const tanka = '春の夜の\n夢ばかりなる\n手枕に'
  // When
  const lines = splitTankaLines(tanka)
  // Then
  assert.deepEqual(lines, ['春の夜の', '夢ばかりなる', '手枕に'])
})

test('splitTankaLines: 先頭・途中・末尾の空行を捨てる', () => {
  // Given
  const tanka = '\n春の夜の\n\n夢ばかりなる\n'
  // When
  const lines = splitTankaLines(tanka)
  // Then
  assert.deepEqual(lines, ['春の夜の', '夢ばかりなる'])
})

const BLANK_LINES = [
  { label: '半角空白', blank: '  ' },
  { label: 'タブ', blank: '\t' },
  { label: '全角空白', blank: '　' },
]

for (const { label, blank } of BLANK_LINES) {
  test(`splitTankaLines: ${label}だけの行を捨てる`, () => {
    // Given
    const tanka = `春の夜の\n${blank}\n夢ばかりなる`
    // When
    const lines = splitTankaLines(tanka)
    // Then
    assert.deepEqual(lines, ['春の夜の', '夢ばかりなる'])
  })
}

test('splitTankaLines: 残した行の前後の空白は削らない', () => {
  // Given
  const tanka = '　春の夜の \n 夢ばかりなる　'
  // When
  const lines = splitTankaLines(tanka)
  // Then
  assert.deepEqual(lines, ['　春の夜の ', ' 夢ばかりなる　'])
})

test('splitTankaLines: 改行の無い短歌は 1 行だけ返す', () => {
  // Given
  const tanka = '春の夜の夢ばかりなる手枕に'
  // When
  const lines = splitTankaLines(tanka)
  // Then
  assert.deepEqual(lines, ['春の夜の夢ばかりなる手枕に'])
})

test('splitTankaLines: 空文字なら空の配列を返す', () => {
  // Given/When
  const lines = splitTankaLines('')
  // Then
  assert.deepEqual(lines, [])
})

test('splitTankaLines: 空白だけの行しか無ければ空の配列を返す', () => {
  // Given
  const tanka = ' \n\t\n　'
  // When
  const lines = splitTankaLines(tanka)
  // Then
  assert.deepEqual(lines, [])
})

test('groupTagsByCategory: 離れて並ぶ同じ category のタグを 1 つにまとめる', () => {
  // Given
  const love = createTag({ id: 1, name: '恋', category: 'theme' })
  const cherry = createTag({ id: 2, name: '桜', category: 'kigo' })
  const travel = createTag({ id: 3, name: '旅', category: 'theme' })
  // When
  const groups = groupTagsByCategory([love, cherry, travel])
  // Then
  assert.deepEqual(groups, { theme: [love, travel], kigo: [cherry] })
})

test('groupTagsByCategory: category は初めて出た順に並ぶ', () => {
  // Given: 英字順・表示名の五十音順・表示名の対応表の順のどれとも違う並び
  const tags = ['theme', 'kigo', 'place', 'emotion', 'theme'].map(
    (category, index) => createTag({ id: index + 1, category }),
  )
  // When
  const groups = groupTagsByCategory(tags)
  // Then: deepEqual はオブジェクトのキーの順を見ないので、配列にして比べる
  assert.deepEqual(Object.keys(groups), ['theme', 'kigo', 'place', 'emotion'])
})

test('groupTagsByCategory: 同じ category の中では入力の順を保つ', () => {
  // Given: id の昇順でも降順でもない並び
  const tags = [2, 3, 1].map((id) => createTag({ id, category: 'kigo' }))
  // When
  const groups = groupTagsByCategory(tags)
  // Then
  assert.deepEqual(
    groups.kigo.map((tag) => tag.id),
    [2, 3, 1],
  )
})

test('groupTagsByCategory: category が 1 種類なら、まとまりを 1 つだけ返す', () => {
  // Given
  const joy = createTag({ id: 1, name: '喜び', category: 'emotion' })
  const sorrow = createTag({ id: 2, name: '悲しみ', category: 'emotion' })
  // When
  const groups = groupTagsByCategory([joy, sorrow])
  // Then
  assert.deepEqual(groups, { emotion: [joy, sorrow] })
})

test('groupTagsByCategory: 空の配列なら空のオブジェクトを返す', () => {
  // Given/When
  const groups = groupTagsByCategory([])
  // Then
  assert.deepEqual(groups, {})
})

test('groupTagsByCategory: 入力の配列を書き換えない', () => {
  // Given
  const tags = ['theme', 'kigo', 'theme'].map((category, index) =>
    createTag({ id: index + 1, category }),
  )
  const before = structuredClone(tags)
  // When
  groupTagsByCategory(tags)
  // Then
  assert.deepEqual(tags, before)
})

const KNOWN_CATEGORIES = [
  { category: 'kigo', displayName: '季語' },
  { category: 'emotion', displayName: '感情' },
  { category: 'theme', displayName: 'テーマ' },
  { category: 'place', displayName: '場所' },
]

for (const { category, displayName } of KNOWN_CATEGORIES) {
  test(`getCategoryDisplayName: ${category} なら「${displayName}」を返す`, () => {
    // Given/When
    const actual = getCategoryDisplayName(category)
    // Then
    assert.equal(actual, displayName)
  })
}

test('getCategoryDisplayName: 未知の category はそのまま返す', () => {
  // Given/When
  const actual = getCategoryDisplayName('season')
  // Then
  assert.equal(actual, 'season')
})

test('formatTankaDate: Z の無いローカル時刻の文字列を「2025年3月8日」の形にする', () => {
  // Given: Z を付けないので、どのタイムゾーンで実行しても同じ日になる
  const createdAt = '2025-03-08T12:00:00'
  // When
  const formatted = formatTankaDate(createdAt)
  // Then
  assert.equal(formatted, '2025年3月8日')
})

test('formatTankaDate: 日付として読めない文字列なら、toLocaleDateString と同じ値を返す', () => {
  // Given
  const createdAt = 'x'
  // When
  const formatted = formatTankaDate(createdAt)
  // Then: 切り出す前の TankaCard と同じ式で求めた値と比べる
  const expected = new Date(createdAt).toLocaleDateString('ja-JP', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  assert.equal(formatted, expected)
})
