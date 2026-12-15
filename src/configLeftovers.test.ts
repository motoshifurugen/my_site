// 静的エクスポートをやめたあとに設定ファイルへ残っていた行が戻らないことを固定する
// テスト（Issue #557）。
//
// #540（#538）で GitHub Pages 版の静的エクスポートをやめた。next.config.mjs に
// コメントアウトした `output: "export"` が、docker-compose.yml に src のどこからも
// 読まない `API_URL` の環境変数が残っていたので消した。どちらも読む人に「まだ使う
// 設定」と思わせるので、文字列が戻ったら落とす。ARCHITECTURE.md にあった
// `API_URL` の注記の段落も、消した変数を説明するだけになったので消した。
//
// next.config.mjs の `output` は grep と同じ強さで調べ、コメントの中でも検出する。
// docker-compose.yml の `NEXT_PUBLIC_API_URL` はクライアントが使うので残す。
//
// Issue #560 で、GitHub Pages のビルド中に API をポート 3001 で立てる npm
// スクリプトも消した。呼ぶワークフローが無くなったのに名前が残ると「API を別ポートで
// 立てる手順がまだある」と読めるので、package.json と ARCHITECTURE.md に戻ったら
// 落とす。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import nextConfig from '../next.config.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

const readRootFile = (name: string): string =>
  readFileSync(join(ROOT, name), 'utf8')

// Issue #560 の受け入れ条件の grep にこのファイルが当たらないよう、名前を分けて書く
const REMOVED_API_PORT_SCRIPT = ['start', 'api'].join(':')

test('next.config.mjs に output の文字列が無い（コメントも含む）', () => {
  // Given: リポジトリ直下の next.config.mjs
  const source = readRootFile('next.config.mjs')

  // When / Then: `output` がどこにも出てこない
  assert.doesNotMatch(source, /output/)
})

test('next.config.mjs のキーは images・basePath・assetPrefix・staticPageGenerationTimeout のまま', () => {
  // Given: next.config.mjs が書き出す設定
  // When: キーを並べる（assetPrefix は NODE_ENV で値が変わるのでキーだけ見る）
  const keys = Object.keys(nextConfig).sort()

  // Then: output を消しただけで、ほかのキーは増えも減りもしない
  assert.deepEqual(keys, [
    'assetPrefix',
    'basePath',
    'images',
    'staticPageGenerationTimeout',
  ])
})

test('docker-compose.yml に API_URL= の環境変数が無い', () => {
  // Given: リポジトリ直下の docker-compose.yml
  const source = readRootFile('docker-compose.yml')

  // When / Then: `- API_URL=` で始まる行が無い（NEXT_PUBLIC_API_URL は当たらない）
  assert.doesNotMatch(source, /^\s*-\s*API_URL=/m)
})

test('docker-compose.yml の NEXT_PUBLIC_API_URL=/my_site/api はちょうど 1 行残る', () => {
  // Given: リポジトリ直下の docker-compose.yml
  const source = readRootFile('docker-compose.yml')

  // When: NEXT_PUBLIC_API_URL を設定する行を数える
  const lines = source
    .split('\n')
    .filter((line) => line.trim() === '- NEXT_PUBLIC_API_URL=/my_site/api')

  // Then: API_URL を消すときに巻き込んで消していない
  assert.equal(lines.length, 1)
})

test('ARCHITECTURE.md に API_URL の注記の段落が無い', () => {
  // Given: リポジトリ直下の ARCHITECTURE.md
  const source = readRootFile('ARCHITECTURE.md')

  // When / Then: 受け入れ条件の grep と同じく「`API_URL` is declared」が出てこない
  assert.doesNotMatch(source, /`API_URL` is declared/)
})

test('package.json の scripts に API をポート 3001 で立てる npm スクリプトが無い', () => {
  // Given: リポジトリ直下の package.json
  const pkg: { scripts: Record<string, string> } = JSON.parse(
    readRootFile('package.json'),
  )

  // When / Then: scripts に消したスクリプトのキーが無い
  assert.equal(Object.hasOwn(pkg.scripts, REMOVED_API_PORT_SCRIPT), false)
})

test('ARCHITECTURE.md に API をポート 3001 で立てる npm スクリプトの名前が無い', () => {
  // Given: リポジトリ直下の ARCHITECTURE.md
  const source = readRootFile('ARCHITECTURE.md')

  // When / Then: Scripts の JSON ブロックからも本文からも名前が消えている
  assert.equal(source.includes(REMOVED_API_PORT_SCRIPT), false)
})
