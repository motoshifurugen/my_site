// Issue #395: ChapterPlayer から data/transitionStyle.ts へ移す 2 つの関数の動きを固定する。
//
// - getTransitionOverlayStyle: 場面切り替えの段階から白い幕の style を決める
// - getTextBoxStyle: 場面切り替えの段階からテキスト枠の style を決める
//
// 移す前の ChapterPlayer と同じ値を返すことを確かめる。
// deepEqual は strict 版なので、余分なキーがあるとき（値が undefined でも）も失敗する。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getTextBoxStyle, getTransitionOverlayStyle } from './transitionStyle'

test('getTransitionOverlayStyle: idle なら透明で、transition も背景色も無い', () => {
  // Given: 場面を切り替えていない
  // When: 白い幕の style を求める
  // Then: 透明で、クリックを受けない
  assert.deepEqual(getTransitionOverlayStyle('idle'), {
    opacity: 0,
    pointerEvents: 'none',
  })
})

test('getTransitionOverlayStyle: fadeOut なら透明で 0.8s の transition を持ち、背景色は無い', () => {
  // Given: 前の場面が消えていく段階
  // When: 白い幕の style を求める
  // Then: 透明で、0.8s の ease-out を持つ
  assert.deepEqual(getTransitionOverlayStyle('fadeOut'), {
    opacity: 0,
    transition: 'opacity 0.8s ease-out',
    pointerEvents: 'none',
  })
})

test('getTransitionOverlayStyle: white なら 0.4s の ease-in で幕を出す', () => {
  // Given: 白い幕が出てくる段階
  // When: 白い幕の style を求める
  // Then: 不透明で、背景色と 0.4s の ease-in を持つ
  assert.deepEqual(getTransitionOverlayStyle('white'), {
    opacity: 1,
    backgroundColor: 'rgba(220, 220, 220, 1)',
    transition: 'opacity 0.4s ease-in',
    pointerEvents: 'none',
  })
})

test('getTransitionOverlayStyle: waiting なら幕を出したままで、transition は無い', () => {
  // Given: 白い幕で覆ったまま待つ段階
  // When: 白い幕の style を求める
  // Then: 不透明で、背景色を持つ
  assert.deepEqual(getTransitionOverlayStyle('waiting'), {
    opacity: 1,
    backgroundColor: 'rgba(220, 220, 220, 1)',
    pointerEvents: 'none',
  })
})

test('getTransitionOverlayStyle: fadeIn なら 0.4s の ease-out で幕を消す', () => {
  // Given: 白い幕が消えていく段階
  // When: 白い幕の style を求める
  // Then: 透明で、背景色と 0.4s の ease-out を持つ
  assert.deepEqual(getTransitionOverlayStyle('fadeIn'), {
    opacity: 0,
    backgroundColor: 'rgba(220, 220, 220, 1)',
    transition: 'opacity 0.4s ease-out',
    pointerEvents: 'none',
  })
})

test('getTextBoxStyle: idle なら空のオブジェクト', () => {
  // Given: 場面を切り替えていない
  // When: テキスト枠の style を求める
  // Then: style を何も足さない
  assert.deepEqual(getTextBoxStyle('idle'), {})
})

test('getTextBoxStyle: fadeOut なら 0.8s の ease-out で消す', () => {
  // Given: 前の場面が消えていく段階
  // When: テキスト枠の style を求める
  // Then: 透明で、0.8s の ease-out を持つ
  assert.deepEqual(getTextBoxStyle('fadeOut'), {
    opacity: 0,
    transition: 'opacity 0.8s ease-out',
  })
})

test('getTextBoxStyle: white なら transition 無しで消したまま', () => {
  // Given: 白い幕が出てくる段階
  // When: テキスト枠の style を求める
  // Then: 透明で、transition は none
  assert.deepEqual(getTextBoxStyle('white'), {
    opacity: 0,
    transition: 'none',
  })
})

test('getTextBoxStyle: waiting なら transition 無しで消したまま', () => {
  // Given: 白い幕で覆ったまま待つ段階
  // When: テキスト枠の style を求める
  // Then: 透明で、transition は none
  assert.deepEqual(getTextBoxStyle('waiting'), {
    opacity: 0,
    transition: 'none',
  })
})

test('getTextBoxStyle: fadeIn なら transition 無しで消したまま', () => {
  // Given: 白い幕が消えていく段階
  // When: テキスト枠の style を求める
  // Then: 透明で、transition は none
  assert.deepEqual(getTextBoxStyle('fadeIn'), {
    opacity: 0,
    transition: 'none',
  })
})
