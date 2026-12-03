// Issue #440: map ストアの契約を固定する。
//
// はじめは rows が 20 行。
// addRows は rows の後ろに 20 行を足し、前からある行は同じ要素のまま先頭に残す。
// reset は rows を 20 行に戻す。
//
// 実行: `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import useMapStore from './map'

const rowsPerGeneration = 20

beforeEach(() => {
  useMapStore.getState().reset()
})

test('はじめは rows が 20 行', () => {
  // Given: ストアを作ったときの状態
  // When: 初期状態を読む（beforeEach の reset と区別するため getInitialState を使う）
  const initial = useMapStore.getInitialState()
  // Then: 20 行
  assert.equal(initial.rows.length, rowsPerGeneration)
})

test('addRows は rows を 20 行増やす', () => {
  // Given: 20 行
  const before = useMapStore.getState().rows
  // When: addRows を呼ぶ
  useMapStore.getState().addRows()
  // Then: 20 行増える
  assert.equal(
    useMapStore.getState().rows.length,
    before.length + rowsPerGeneration,
  )
})

test('addRows のあとも前からある行は同じ要素のまま先頭に残る', () => {
  // Given: 20 行
  const before = useMapStore.getState().rows
  // When: addRows を呼ぶ
  useMapStore.getState().addRows()
  // Then: 先頭の 20 行は前と同じ要素（参照が同じ）
  const after = useMapStore.getState().rows
  before.forEach((row, index) => {
    assert.equal(after[index], row)
  })
})

test('reset は rows を 20 行に戻す', () => {
  // Given: addRows で 40 行
  useMapStore.getState().addRows()
  assert.equal(useMapStore.getState().rows.length, rowsPerGeneration * 2)
  // When: reset を呼ぶ
  useMapStore.getState().reset()
  // Then: 20 行
  assert.equal(useMapStore.getState().rows.length, rowsPerGeneration)
})
