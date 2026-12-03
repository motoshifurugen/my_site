// Issue #344: game ストアの契約を固定する。
//
// はじめは status が running、score が 0。
// updateScore は今より大きい行だけをスコアに反映し、スコアを下げない。
// endGame は status を over にする。
// reset は status を over にしてマップと player を戻し、次のフレームで
// status を running、score を 0 にする。次のフレームは requestAnimationFrame を
// 差し替え、渡されたコールバックをテストの中で呼んで進める。
//
// 実行: `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import useGameStore from './game'
import useMapStore from './map'
import { state as playerState, reset as resetPlayerStore } from './player'

const initialRowCount = 20

// Node には requestAnimationFrame が無いので、テストの間だけ差し替えて終わったら戻す。
const withRequestAnimationFrameStub = (
  body: (callbacks: FrameRequestCallback[]) => void,
): void => {
  const originalRequestAnimationFrame = globalThis.requestAnimationFrame
  const callbacks: FrameRequestCallback[] = []
  globalThis.requestAnimationFrame = (callback) => {
    callbacks.push(callback)
    return callbacks.length
  }
  try {
    body(callbacks)
  } finally {
    globalThis.requestAnimationFrame = originalRequestAnimationFrame
  }
}

beforeEach(() => {
  resetPlayerStore()
  useGameStore.setState({ status: 'running', score: 0 })
})

test('はじめは status が running、score が 0', () => {
  // Given: ストアを作ったときの状態
  // When: 初期状態を読む（beforeEach の setState と区別するため getInitialState を使う）
  const initial = useGameStore.getInitialState()
  // Then: running と 0
  assert.equal(initial.status, 'running')
  assert.equal(initial.score, 0)
})

test('updateScore は今より大きい行をスコアに反映する', () => {
  // Given: score 0
  // When: 行 3 を渡す
  useGameStore.getState().updateScore(3)
  // Then: score は 3
  assert.equal(useGameStore.getState().score, 3)
})

test('updateScore は今より小さい行ではスコアを下げない', () => {
  // Given: score 3
  useGameStore.getState().updateScore(3)
  // When: 行 1 を渡す
  useGameStore.getState().updateScore(1)
  // Then: score は 3 のまま
  assert.equal(useGameStore.getState().score, 3)
})

test('updateScore は今と同じ行ではスコアを変えない', () => {
  // Given: score 3
  useGameStore.getState().updateScore(3)
  // When: 同じ行 3 を渡す
  useGameStore.getState().updateScore(3)
  // Then: score は 3 のまま
  assert.equal(useGameStore.getState().score, 3)
})

test('endGame は status を over にする', () => {
  // Given: status が running
  // When: endGame を呼ぶ
  useGameStore.getState().endGame()
  // Then: status は over
  assert.equal(useGameStore.getState().status, 'over')
})

test('reset を呼んだ直後、次のフレームの前は status が over', () => {
  withRequestAnimationFrameStub((callbacks) => {
    // Given: status が running
    // When: reset を呼ぶ
    useGameStore.getState().reset()
    // Then: 次のフレームを 1 つ頼み、status は over のまま
    assert.equal(callbacks.length, 1)
    assert.equal(useGameStore.getState().status, 'over')
  })
})

test('reset の次のフレームで status が running、score が 0 になる', () => {
  withRequestAnimationFrameStub((callbacks) => {
    // Given: score 5 で reset を呼んだあと
    useGameStore.getState().updateScore(5)
    useGameStore.getState().reset()
    // When: 次のフレームのコールバックを呼ぶ
    callbacks[0](0)
    // Then: running と 0
    assert.equal(useGameStore.getState().status, 'running')
    assert.equal(useGameStore.getState().score, 0)
  })
})

test('reset はマップの rows を 20 行に戻す', () => {
  withRequestAnimationFrameStub(() => {
    // Given: addRows で 40 行
    useMapStore.getState().reset()
    useMapStore.getState().addRows()
    assert.equal(useMapStore.getState().rows.length, initialRowCount * 2)
    // When: reset を呼ぶ
    useGameStore.getState().reset()
    // Then: 20 行
    assert.equal(useMapStore.getState().rows.length, initialRowCount)
  })
})

test('reset は player の currentRow と currentTile を 0 に戻す', () => {
  withRequestAnimationFrameStub(() => {
    // Given: player が行 3、タイル 2 にいる
    playerState.currentRow = 3
    playerState.currentTile = 2
    // When: reset を呼ぶ
    useGameStore.getState().reset()
    // Then: どちらも 0
    assert.equal(playerState.currentRow, 0)
    assert.equal(playerState.currentTile, 0)
  })
})
