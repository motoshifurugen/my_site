// scoreChartLayout（ScoreChart が点・折れ線・軸の座標を決める関数）の単体テスト（Issue #676）。
//
// 切り出す前は ScoreChart.tsx の中に式が直接書かれていた。期待値は関数を通さず、その式を
// そのままテストに書いて出す。式の中の数値も ScoreChart.tsx にあった定数の値を直接書き、
// 定数の値が変わったときにも SVG の属性の値が変わったことを検出できるようにする。
// path の d には数値がそのまま文字列として入るので、浮動小数点の末尾まで一致することを固定する。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { ScoreTest } from '../types'
import {
  HEIGHT,
  PADDING_BOTTOM,
  PADDING_LEFT,
  PADDING_RIGHT,
  PADDING_TOP,
  WIDTH,
  getPathForSkill,
  xForIndex,
  yForScore,
} from './scoreChartLayout'

// 切り出す前の ScoreChart.tsx の式（WIDTH=320, HEIGHT=200, PADDING_LEFT=35,
// PADDING_RIGHT=20, PADDING_TOP=20, PADDING_BOTTOM=30）
const originalX = (index: number, length: number) =>
  (index / (length - 1)) * (320 - 35 - 20) + 35

const originalY = (score: number, minScore: number, maxScore: number) =>
  200 - ((score - minScore) / (maxScore - minScore)) * (200 - 20 - 30) - 30

const createTest = (overrides: Partial<ScoreTest> = {}): ScoreTest => ({
  date: '1/1',
  Overall: 5,
  Listening: 5,
  Reading: 5,
  Writing: 5,
  Speaking: 5,
  ...overrides,
})

test('xForIndex: 2件のとき先頭の点の x が PADDING_LEFT になる', () => {
  // Given
  const count = 2
  // When
  const x = xForIndex(0, count)
  // Then
  assert.equal(x, PADDING_LEFT)
})

test('xForIndex: 2件のとき最後の点の x が WIDTH - PADDING_RIGHT になる', () => {
  // Given
  const count = 2
  // When
  const x = xForIndex(count - 1, count)
  // Then
  assert.equal(x, WIDTH - PADDING_RIGHT)
})

test('xForIndex: 8件のとき先頭の点の x が PADDING_LEFT になる', () => {
  // Given
  const count = 8
  // When
  const x = xForIndex(0, count)
  // Then
  assert.equal(x, PADDING_LEFT)
})

test('xForIndex: 8件のとき最後の点の x が WIDTH - PADDING_RIGHT になる', () => {
  // Given
  const count = 8
  // When
  const x = xForIndex(count - 1, count)
  // Then
  assert.equal(x, WIDTH - PADDING_RIGHT)
})

test('xForIndex: 途中の点の x が切り出す前の式と一致する', () => {
  // Given
  const cases: Array<[index: number, count: number]> = [
    [1, 8],
    [3, 8],
    [5, 8],
    [6, 8],
    [1, 3],
    [2, 7],
  ]
  // When
  const actual = cases.map(([index, count]) => xForIndex(index, count))
  // Then
  assert.deepEqual(
    actual,
    cases.map(([index, count]) => originalX(index, count)),
  )
})

test('xForIndex: 1件のとき x が PADDING_LEFT になり NaN にならない', () => {
  // Given
  const count = 1
  // When
  const x = xForIndex(0, count)
  // Then
  assert.equal(Number.isNaN(x), false)
  assert.equal(x, PADDING_LEFT)
})

test('yForScore: IELTS 相当の範囲 (3, 9) で minScore の y が HEIGHT - PADDING_BOTTOM になる', () => {
  // Given
  const minScore = 3
  const maxScore = 9
  // When
  const y = yForScore(minScore, minScore, maxScore)
  // Then
  assert.equal(y, HEIGHT - PADDING_BOTTOM)
})

test('yForScore: IELTS 相当の範囲 (3, 9) で maxScore の y が PADDING_TOP になる', () => {
  // Given
  const minScore = 3
  const maxScore = 9
  // When
  const y = yForScore(maxScore, minScore, maxScore)
  // Then
  assert.equal(y, PADDING_TOP)
})

test('yForScore: Duolingo 相当の範囲 (40, 140) で minScore の y が HEIGHT - PADDING_BOTTOM になる', () => {
  // Given
  const minScore = 40
  const maxScore = 140
  // When
  const y = yForScore(minScore, minScore, maxScore)
  // Then
  assert.equal(y, HEIGHT - PADDING_BOTTOM)
})

test('yForScore: Duolingo 相当の範囲 (40, 140) で maxScore の y が PADDING_TOP になる', () => {
  // Given
  const minScore = 40
  const maxScore = 140
  // When
  const y = yForScore(maxScore, minScore, maxScore)
  // Then
  assert.equal(y, PADDING_TOP)
})

test('yForScore: 範囲の途中のスコアの y が切り出す前の式と一致する', () => {
  // Given
  const cases: Array<[score: number, minScore: number, maxScore: number]> = [
    [4.38, 3, 9],
    [5, 3, 9],
    [5.63, 3, 9],
    [6.5, 3, 9],
    [7, 3, 9],
    [95, 40, 140],
    [115, 40, 140],
  ]
  // When
  const actual = cases.map(([score, minScore, maxScore]) =>
    yForScore(score, minScore, maxScore),
  )
  // Then
  assert.deepEqual(
    actual,
    cases.map(([score, minScore, maxScore]) =>
      originalY(score, minScore, maxScore),
    ),
  )
})

test('getPathForSkill: 各点の x,y を空白でつないだ文字列が切り出す前の式と一致する', () => {
  // Given
  const tests = [
    createTest({ date: '8/28', Overall: 4.38, Writing: 4.5 }),
    createTest({ date: '9/12', Overall: 5.63, Writing: 6 }),
    createTest({ date: '9/26', Overall: 6.5, Writing: 5.5 }),
  ]
  // When
  const path = getPathForSkill(tests, 'Overall', 3, 9)
  // Then
  const expected = [
    `${originalX(0, 3)},${originalY(4.38, 3, 9)}`,
    `${originalX(1, 3)},${originalY(5.63, 3, 9)}`,
    `${originalX(2, 3)},${originalY(6.5, 3, 9)}`,
  ].join(' ')
  assert.equal(path, expected)
})

test('getPathForSkill: 指定した skill のスコアで y を出す', () => {
  // Given
  const tests = [
    createTest({ Overall: 4.38, Writing: 4.5 }),
    createTest({ Overall: 5.63, Writing: 6 }),
  ]
  // When
  const path = getPathForSkill(tests, 'Writing', 3, 9)
  // Then
  const expected = [
    `${originalX(0, 2)},${originalY(4.5, 3, 9)}`,
    `${originalX(1, 2)},${originalY(6, 3, 9)}`,
  ].join(' ')
  assert.equal(path, expected)
})

test('getPathForSkill: 1件のとき x が PADDING_LEFT の1点だけを返し NaN を含まない', () => {
  // Given
  const tests = [createTest({ Overall: 115 })]
  // When
  const path = getPathForSkill(tests, 'Overall', 40, 140)
  // Then
  const coordinates = path.split(',').map(Number)
  assert.equal(coordinates.some(Number.isNaN), false)
  assert.equal(path, `${PADDING_LEFT},${originalY(115, 40, 140)}`)
})
