// StatCard の角丸統一・影集約の契約を固定する単体テスト
// （Issue #223 UI刷新 1/3 / TDD 先行）。
//
// #223 はカード類の角丸を揃え、shadow-sm を boxShadow の card トークンへ集約する。
// #582 で面の角丸を rounded-surface（12px）へ置き換える。StatCard は表裏 2 面を
// 持つフリップカードのため、両面が rounded-surface + shadow-card になることを固定する。
//
// 既存の StatCard.test.tsx と同じく、node:test と renderToStaticMarkup のみで構成する。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は rounded-2xl/shadow-sm のままのため RED、実装後に GREEN になることを期待する。

import { BookOpen } from 'lucide-react'
import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

interface StatItem {
  icon: unknown
  label: string
  value: string
}
type StatCardProps = { stat: StatItem; index: number }

const stat: StatItem = {
  icon: BookOpen,
  label: 'Classes Taken',
  value: '512 Hours',
}

let StatCard: React.FC<StatCardProps>
before(async () => {
  StatCard = (await import('./StatCard'))
    .default as unknown as React.FC<StatCardProps>
})

const render = () => renderToStaticMarkup(<StatCard stat={stat} index={0} />)

test('StatCard: 表裏 2 面（面）の角丸を rounded-surface にする', () => {
  // Given/When: StatCard を描画する
  const html = render()
  // Then: 表と裏の両面が面のトークン rounded-surface（12px）である
  const faces = html.match(/\brounded-surface\b/g)
  assert.ok(faces && faces.length >= 2, '表裏 2 面が rounded-surface を含む')
})

test('StatCard: 旧角丸 rounded-lg（8px）を残さない', () => {
  // Given/When: StatCard を描画する
  const html = render()
  // Then: 4 段にない 8px の rounded-lg は使われていない
  assert.doesNotMatch(html, /\brounded-lg\b/, 'rounded-lg を含まない')
})

test('StatCard: 旧 rounded-2xl を残さない', () => {
  // Given/When: StatCard を描画する
  const html = render()
  // Then: 角丸統一により rounded-2xl は使われていない
  assert.ok(!html.includes('rounded-2xl'), 'rounded-2xl を含まない')
})

test('StatCard: 影を shadow-card トークンに集約する', () => {
  // Given/When: StatCard を描画する
  const html = render()
  // Then: shadow-card（基底トークン）へ集約されている
  assert.match(html, /shadow-card(?!-hover)/, 'shadow-card を含む')
})

test('StatCard: 旧 shadow-sm を残さない', () => {
  // Given/When: StatCard を描画する
  const html = render()
  // Then: 集約により shadow-sm は使われていない
  assert.ok(!html.includes('shadow-sm'), 'shadow-sm を含まない')
})
