// parseCodeClassName（ArticleContent の code レンダラーが、MDX のコードブロックの className から
// CodeBlock に渡す言語とファイル名を取り出す関数）の単体テスト（Issue #662）。
//
// 記事はフェンスを ```bash:ターミナル のように「言語:ファイル名」で書き、MDX はそれを
// className "language-bash:ターミナル" にする。切り出す前の式
// (className || '').replace('language-', '').split(':') と同じ値を返すことを固定する。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseCodeClassName } from './parseCodeClassName'

test('parseCodeClassName: 言語とファイル名をコロンで分ける', () => {
  // Given
  const className = 'language-bash:ターミナル'
  // When
  const { language, fileName } = parseCodeClassName(className)
  // Then
  assert.equal(language, 'bash')
  assert.equal(fileName, 'ターミナル')
})

test('parseCodeClassName: スラッシュを含むファイル名をそのまま返す', () => {
  // Given
  const className = 'language-javascript:/profile/page.tsx'
  // When
  const { language, fileName } = parseCodeClassName(className)
  // Then
  assert.equal(language, 'javascript')
  assert.equal(fileName, '/profile/page.tsx')
})

test('parseCodeClassName: コロンが無ければファイル名は undefined になる', () => {
  // Given
  const className = 'language-ts'
  // When
  const { language, fileName } = parseCodeClassName(className)
  // Then
  assert.equal(language, 'ts')
  assert.equal(fileName, undefined)
})

test('parseCodeClassName: 空文字では言語が空文字、ファイル名が undefined になる', () => {
  // Given
  const className = ''
  // When
  const { language, fileName } = parseCodeClassName(className)
  // Then
  assert.equal(language, '')
  assert.equal(fileName, undefined)
})

test('parseCodeClassName: undefined では言語が空文字、ファイル名が undefined になる', () => {
  // Given
  const className = undefined
  // When
  const { language, fileName } = parseCodeClassName(className)
  // Then
  assert.equal(language, '')
  assert.equal(fileName, undefined)
})

test('parseCodeClassName: 2つ目以降のコロンの後ろはファイル名に含めない', () => {
  // Given
  const className = 'language-a:b:c'
  // When
  const { language, fileName } = parseCodeClassName(className)
  // Then
  assert.equal(language, 'a')
  assert.equal(fileName, 'b')
})

test('parseCodeClassName: 先頭に無い language- も、最初の1つだけを取り除く', () => {
  // Given
  const className = 'x language-js language-ts'
  // When
  const { language, fileName } = parseCodeClassName(className)
  // Then
  assert.equal(language, 'x js language-ts')
  assert.equal(fileName, undefined)
})
