// Issue #669: TapRipple から data/tapRipple.ts へ移す 2 つの関数の動きを固定する。
//
// - toRipplePosition: 画面上の座標から、コンテナの left・top を引いてコンテナの中の座標にする
// - shouldRippleOnClick: click の detail が 0 より大きいときだけ波紋を出す
//   （キーボードで起きた click は detail が 0 なので出さない）
//
// left と top は別の値にして、x と y の取り違えや left と top の取り違えを見分けられるようにする。
// deepEqual は strict 版なので、余分なキーがあるときも失敗する。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shouldRippleOnClick, toRipplePosition } from './tapRipple'

test('toRipplePosition: rect の left を x から、top を y から引く', () => {
  // Given: コンテナが画面の left 100・top 30 にある
  // When: 画面上の (150, 80) をコンテナの中の座標に直す
  // Then: (50, 50) になる
  assert.deepEqual(toRipplePosition(150, 80, { left: 100, top: 30 }), {
    x: 50,
    y: 50,
  })
})

test('toRipplePosition: x と y で別の値を引いた結果がそれぞれの軸に入る', () => {
  // Given: コンテナが画面の left 40・top 10 にある
  // When: 画面上の (100, 200) をコンテナの中の座標に直す
  // Then: x は 100 - 40、y は 200 - 10 になる
  assert.deepEqual(toRipplePosition(100, 200, { left: 40, top: 10 }), {
    x: 60,
    y: 190,
  })
})

test('toRipplePosition: rect が 0,0 なら画面上の座標をそのまま返す', () => {
  // Given: コンテナが画面の左上にある
  // When: 画面上の (12, 34) をコンテナの中の座標に直す
  // Then: (12, 34) のまま
  assert.deepEqual(toRipplePosition(12, 34, { left: 0, top: 0 }), {
    x: 12,
    y: 34,
  })
})

test('toRipplePosition: コンテナの左上より外側の座標は負の値のまま返す', () => {
  // Given: コンテナが画面の left 100・top 30 にある
  // When: コンテナの左上より外側にある画面上の (10, 5) を直す
  // Then: 0 に丸めず、(-90, -25) を返す
  assert.deepEqual(toRipplePosition(10, 5, { left: 100, top: 30 }), {
    x: -90,
    y: -25,
  })
})

test('shouldRippleOnClick: detail が 0（キーボードで起きた click）なら false', () => {
  // Given: Enter や Space で起きた click
  // When: 波紋を出すか判定する
  // Then: 出さない
  assert.equal(shouldRippleOnClick(0), false)
})

test('shouldRippleOnClick: detail が 1（1 回のクリック）なら true', () => {
  // Given: マウスやタップで 1 回クリックした
  // When: 波紋を出すか判定する
  // Then: 出す
  assert.equal(shouldRippleOnClick(1), true)
})

test('shouldRippleOnClick: detail が 2（ダブルクリックの 2 回目）なら true', () => {
  // Given: 続けて 2 回クリックした
  // When: 波紋を出すか判定する
  // Then: 出す
  assert.equal(shouldRippleOnClick(2), true)
})
