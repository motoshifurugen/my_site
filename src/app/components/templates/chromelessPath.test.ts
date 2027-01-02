// chromelessPath（ClientWrapper がヘッダーとフッターを出さないページかを決める関数）の
// 単体テスト（Issue #671）。
//
// 切り出す前の ClientWrapper は、usePathname() の値を basePath 付き（/my_site/...）と
// 無しの両方について startsWith で調べ、6つのページでヘッダーとフッターを隠していた。
// どのパスを書き落としても落ちるよう、6つのパスを basePath 付きと無しで別々に確かめる。
// 期待値はリテラルで書く。`${BASE_PATH}/rpg` のように実装と同じ式から作ると、BASE_PATH が
// 変わったときに期待値も一緒に変わり、'/my_site/rpg' を確かめたことにならない。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isChromelessPath } from './chromelessPath'

test('isChromelessPath: basePath 付きの /my_site/rpg は隠す', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/my_site/rpg'), true)
})

test('isChromelessPath: basePath 無しの /rpg は隠す', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/rpg'), true)
})

test('isChromelessPath: basePath 付きの /my_site/my-kitchen/privacy は隠す', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/my_site/my-kitchen/privacy'), true)
})

test('isChromelessPath: basePath 無しの /my-kitchen/privacy は隠す', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/my-kitchen/privacy'), true)
})

test('isChromelessPath: basePath 付きの /my_site/hugmi/privacy は隠す', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/my_site/hugmi/privacy'), true)
})

test('isChromelessPath: basePath 無しの /hugmi/privacy は隠す', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/hugmi/privacy'), true)
})

test('isChromelessPath: basePath 付きの /my_site/ng-word-checker/privacy は隠す', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/my_site/ng-word-checker/privacy'), true)
})

test('isChromelessPath: basePath 無しの /ng-word-checker/privacy は隠す', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/ng-word-checker/privacy'), true)
})

test('isChromelessPath: basePath 付きの /my_site/my-kitchen/terms は隠す', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/my_site/my-kitchen/terms'), true)
})

test('isChromelessPath: basePath 無しの /my-kitchen/terms は隠す', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/my-kitchen/terms'), true)
})

test('isChromelessPath: basePath 付きの /my_site/my-kitchen/legal は隠す', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/my_site/my-kitchen/legal'), true)
})

test('isChromelessPath: basePath 無しの /my-kitchen/legal は隠す', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/my-kitchen/legal'), true)
})

test('isChromelessPath: 前方一致なので下の階層の /my_site/rpg/chapter1 も隠す', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/my_site/rpg/chapter1'), true)
})

test('isChromelessPath: basePath 無しのトップページ / は隠さない', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/'), false)
})

test('isChromelessPath: basePath 付きのトップページ /my_site/ は隠さない', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/my_site/'), false)
})

test('isChromelessPath: 一覧にない /my_site/blog は隠さない', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/my_site/blog'), false)
})

test('isChromelessPath: 一覧にないアプリの /my_site/yomoyo/privacy は隠さない', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/my_site/yomoyo/privacy'), false)
})

test('isChromelessPath: hugmi でも一覧にない /hugmi/terms は隠さない', () => {
  // Given/When/Then
  assert.equal(isChromelessPath('/hugmi/terms'), false)
})

test('isChromelessPath: null は隠さない', () => {
  // Given/When/Then: usePathname() が値を返さない場合
  assert.equal(isChromelessPath(null), false)
})
