// skillTimelineLayout（SkillTimeline・ChartHeader・ChartRow が年表の目盛りと棒の位置を決める関数）の
// 単体テスト（Issue #664）。
//
// 切り出す前は3つのコンポーネントの JSX に式が直接書かれていた。期待値は関数を通さず、その式を
// そのままテストに書いて出す。style には `${値}%` がそのまま入るので、数値の差に加えて文字列も比べ、
// 画面に入る値が切り出す前と変わらないことを固定する。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildTimelineYears,
  periodToBarPercent,
  yearToLeftPercent,
} from './skillTimelineLayout'

const TOLERANCE = 1e-9

// SkillTimeline.tsx が渡す年表の終わりの値
const timelineMax = 2024.9
const originalTotalYears = timelineMax - 2019 + 1

const assertClose = (actual: number, expected: number) => {
  assert.ok(
    Math.abs(actual - expected) < TOLERANCE,
    `expected ${expected}, got ${actual}`,
  )
}

test('buildTimelineYears: max = 2024.9 で目盛りの年が 2019 から 2025 まで並ぶ', () => {
  // Given
  const max = timelineMax
  // When
  const { years } = buildTimelineYears(max)
  // Then
  assert.deepEqual(years, [2019, 2020, 2021, 2022, 2023, 2024, 2025])
})

test('buildTimelineYears: totalYears が切り出す前の式 max - 2019 + 1 と一致する', () => {
  // Given
  const max = timelineMax
  // When
  const { totalYears } = buildTimelineYears(max)
  // Then
  assertClose(totalYears, originalTotalYears)
})

test('yearToLeftPercent: 2019 年の left は 0 になる', () => {
  // Given
  const { totalYears } = buildTimelineYears(timelineMax)
  // When
  const left = yearToLeftPercent(2019, totalYears)
  // Then
  assert.equal(left, 0)
})

test('yearToLeftPercent: 目盛りの各年の style.left の文字列が切り出す前の式と同じになる', () => {
  // Given
  const { years, totalYears } = buildTimelineYears(timelineMax)
  // When
  const actual = years.map((year) => `${yearToLeftPercent(year, totalYears)}%`)
  // Then
  const expected = [2019, 2020, 2021, 2022, 2023, 2024, 2025].map(
    (year) => `${((year - 2019) / originalTotalYears) * 100}%`,
  )
  assert.deepEqual(actual, expected)
})

test('periodToBarPercent: { start: 2020.4, end: 2024.6 } の left が切り出す前の式と一致する', () => {
  // Given
  const period = { start: 2020.4, end: 2024.6 }
  const { totalYears } = buildTimelineYears(timelineMax)
  // When
  const { left } = periodToBarPercent(period, totalYears)
  // Then
  assertClose(left, ((2020.4 - 2019) / originalTotalYears) * 100)
})

test('periodToBarPercent: { start: 2020.4, end: 2024.6 } の width が + 0.1 を含む切り出す前の式と一致する', () => {
  // Given
  const period = { start: 2020.4, end: 2024.6 }
  const { totalYears } = buildTimelineYears(timelineMax)
  // When
  const { width } = periodToBarPercent(period, totalYears)
  // Then
  assertClose(width, ((2024.6 - 2020.4 + 0.1) / originalTotalYears) * 100)
})

test('periodToBarPercent: 棒の style.left と style.width の文字列が切り出す前の式と同じになる', () => {
  // Given
  const period = { start: 2020.4, end: 2024.6 }
  const { totalYears } = buildTimelineYears(timelineMax)
  // When
  const { left, width } = periodToBarPercent(period, totalYears)
  // Then
  assert.equal(`${left}%`, `${((2020.4 - 2019) / originalTotalYears) * 100}%`)
  assert.equal(
    `${width}%`,
    `${((2024.6 - 2020.4 + 0.1) / originalTotalYears) * 100}%`,
  )
})
