// basePath モジュール（Issue #597）の契約を固定する単体テスト。
//
// src/config/basePath.ts の isRootPathname は usePathname() の値がトップページかを返し、
// Header と BackgroundWrapper が使う。既存の Header のテストは usePathname が '/' を返す
// モックだけで描画するため、basePath 付きの '/my_site/' や下の階層のパスの戻り値は
// どのテストも確かめていなかった。
// 期待値はリテラルで書く。`${BASE_PATH}/` のように実装と同じ式から作ると、BASE_PATH が
// 変わったときに期待値も一緒に変わり、'/my_site/' を確かめたことにならない。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BASE_PATH, isRootPathname } from './basePath'

test('BASE_PATH: next.config.mjs の basePath と同じ /my_site である', () => {
  // Given/When/Then
  assert.equal(BASE_PATH, '/my_site')
})

test('isRootPathname: basePath なしの / はトップページとみなす', () => {
  // Given/When/Then
  assert.equal(isRootPathname('/'), true)
})

test('isRootPathname: basePath 付きの /my_site/ はトップページとみなす', () => {
  // Given/When/Then
  assert.equal(isRootPathname('/my_site/'), true)
})

test('isRootPathname: null はトップページとみなさない', () => {
  // Given/When/Then: usePathname() が値を返さない場合
  assert.equal(isRootPathname(null), false)
})

test('isRootPathname: 空文字はトップページとみなさない', () => {
  // Given/When/Then
  assert.equal(isRootPathname(''), false)
})

test('isRootPathname: basePath なしの下の階層 /blog はトップページとみなさない', () => {
  // Given/When/Then
  assert.equal(isRootPathname('/blog'), false)
})

test('isRootPathname: basePath 付きの下の階層 /my_site/blog はトップページとみなさない', () => {
  // Given/When/Then
  assert.equal(isRootPathname('/my_site/blog'), false)
})
