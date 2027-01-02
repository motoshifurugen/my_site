// Issue #674: ChapterPlayer から data/sceneView.ts へ移す 3 つの関数の動きを固定する。
//
// - getCurrentLine: 表示する行を決める。範囲外の番号なら先頭の行に戻す
// - shouldShowChoices: options が 1 件以上あり、最後の行で、文字送りが終わったときだけ選択肢を出す
// - getVisibleCharacters: 立ち絵の枠を描くかどうかと、描く立ち絵の配列を決める
//
// 移す前の ChapterPlayer と同じ判定をすることを確かめる。
// 行と立ち絵は別の値にして、どの行・どちらの配列が選ばれたかを見分けられるようにする。
// deepEqual は strict 版なので、余分なキーがあるときも失敗する。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  getCurrentLine,
  getVisibleCharacters,
  shouldShowChoices,
} from './sceneView'

// 行が 3 つのシーン
const threeLineScene = { lines: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] }

// 選択肢を判定するための、行が 3 つで最後の行の番号が 2 のシーン
const choiceScene = (options?: readonly unknown[]) => ({
  lines: [null, null, null],
  options,
})

const lineCharacter = { image: 'line_char' }
const sceneCharacter = { image: 'scene_char' }

test('getCurrentLine: 番号が範囲内ならその行を返す', () => {
  // Given: 行が 3 つのシーン
  // When: 真ん中の番号 1 で行を選ぶ
  // Then: 2 つ目の行になる
  assert.deepEqual(getCurrentLine(threeLineScene, 1), { id: 'b' })
})

test('getCurrentLine: 最後の番号ならその行を返す', () => {
  // Given: 行が 3 つのシーン
  // When: 最後の番号 2 で行を選ぶ
  // Then: 3 つ目の行になる
  assert.deepEqual(getCurrentLine(threeLineScene, 2), { id: 'c' })
})

test('getCurrentLine: 番号が行の数以上なら先頭の行を返す', () => {
  // Given: 行が 3 つのシーン
  // When: 行の数と同じ番号 3 で行を選ぶ
  // Then: 最後の行でも undefined でもなく、先頭の行になる
  assert.deepEqual(getCurrentLine(threeLineScene, 3), { id: 'a' })
})

test('getCurrentLine: 番号が負なら先頭の行を返す', () => {
  // Given: 行が 3 つのシーン
  // When: 番号 -1 で行を選ぶ
  // Then: 先頭の行になる
  assert.deepEqual(getCurrentLine(threeLineScene, -1), { id: 'a' })
})

test('shouldShowChoices: options が 1 件以上で、最後の行で、文字送りが終わっていれば true', () => {
  // Given: 選択肢が 1 件あるシーン
  // When: 最後の行（番号 2）の文字送りが終わった
  // Then: 選択肢を出す
  assert.equal(shouldShowChoices(choiceScene([{}]), 2, true), true)
})

test('shouldShowChoices: options が無ければ false', () => {
  // Given: options を持たないシーン
  // When: 最後の行の文字送りが終わった
  // Then: 選択肢を出さない
  assert.equal(shouldShowChoices(choiceScene(), 2, true), false)
})

test('shouldShowChoices: options が空の配列なら false', () => {
  // Given: options が [] のシーン
  // When: 最後の行の文字送りが終わった
  // Then: 選択肢を出さない
  assert.equal(shouldShowChoices(choiceScene([]), 2, true), false)
})

test('shouldShowChoices: 最後の行より前なら false', () => {
  // Given: 選択肢が 1 件あるシーン
  // When: 最後の 1 つ前の行（番号 1）の文字送りが終わった
  // Then: 選択肢を出さない
  assert.equal(shouldShowChoices(choiceScene([{}]), 1, true), false)
})

test('shouldShowChoices: 番号が最後の行より後ろなら false', () => {
  // Given: 選択肢が 1 件あるシーン
  // When: 行の数と同じ番号 3 で文字送りが終わった
  // Then: 最後の行と等しい番号だけを見るので、選択肢を出さない
  assert.equal(shouldShowChoices(choiceScene([{}]), 3, true), false)
})

test('shouldShowChoices: 文字送りが終わっていなければ false', () => {
  // Given: 選択肢が 1 件あるシーン
  // When: 最後の行の文字送りがまだ終わっていない
  // Then: 選択肢を出さない
  assert.equal(shouldShowChoices(choiceScene([{}]), 2, false), false)
})

test('getVisibleCharacters: 行にだけ立ち絵があれば、枠を描いて行の配列を使う', () => {
  // Given: 行に立ち絵が 1 件あり、シーンには無い
  // When: 描く立ち絵を決める
  // Then: 枠を描き、行の立ち絵を描く
  assert.deepEqual(getVisibleCharacters({ characters: [lineCharacter] }, {}), {
    shouldShowFrame: true,
    characters: [lineCharacter],
  })
})

test('getVisibleCharacters: 行とシーンの両方にあれば、行の配列を使う', () => {
  // Given: 行とシーンに別の立ち絵がある
  // When: 描く立ち絵を決める
  // Then: 枠を描き、シーンではなく行の立ち絵を描く
  assert.deepEqual(
    getVisibleCharacters(
      { characters: [lineCharacter] },
      { characters: [sceneCharacter] },
    ),
    { shouldShowFrame: true, characters: [lineCharacter] },
  )
})

test('getVisibleCharacters: 行に無くシーンにあれば、シーンの配列を使う', () => {
  // Given: 行は characters を持たず、シーンに立ち絵が 1 件ある
  // When: 描く立ち絵を決める
  // Then: 枠を描き、シーンの立ち絵を描く
  assert.deepEqual(getVisibleCharacters({}, { characters: [sceneCharacter] }), {
    shouldShowFrame: true,
    characters: [sceneCharacter],
  })
})

test('getVisibleCharacters: 行にもシーンにも無ければ、枠を描かず空の配列を返す', () => {
  // Given: 行もシーンも characters を持たない
  // When: 描く立ち絵を決める
  // Then: 枠を描かず、undefined ではなく空の配列になる
  assert.deepEqual(getVisibleCharacters({}, {}), {
    shouldShowFrame: false,
    characters: [],
  })
})

test('getVisibleCharacters: 行とシーンの両方が空の配列なら、枠を描かない', () => {
  // Given: 行もシーンも characters が []
  // When: 描く立ち絵を決める
  // Then: どちらも 1 件以上ではないので枠を描かず、配列は空になる
  assert.deepEqual(
    getVisibleCharacters({ characters: [] }, { characters: [] }),
    { shouldShowFrame: false, characters: [] },
  )
})

test('getVisibleCharacters: 行が空の配列でシーンにあれば、枠は描くが配列は空のまま', () => {
  // Given: 行の characters が [] で、シーンに立ち絵が 1 件ある
  // When: 描く立ち絵を決める
  // Then: シーンにあるので枠は描くが、行の [] が選ばれてシーンの立ち絵は描かない
  //       （移す前の ChapterPlayer と同じ結果）
  assert.deepEqual(
    getVisibleCharacters({ characters: [] }, { characters: [sceneCharacter] }),
    { shouldShowFrame: true, characters: [] },
  )
})
