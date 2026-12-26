// parse5 の脆弱性（Issue #594 / TDD 先行）の解消を固定する回帰テスト。
//
// GHSA-wp8c-jm64-5g84 は parse5 7.0.0 - 8.1.0 が対象。parse5 は open-graph-scraper > cheerio の
// 間接依存で、cheerio 1.2.0 が ^7.3.0 に固定しているため、package.json の overrides で 8.1.1 以上へ
// 上げる。parse5-htmlparser2-tree-adapter と parse5-parser-stream の high はこの parse5 を経由して
// 数えられているので、parse5 を上げれば消える。
//
// parse5 8.1.1 は ESM だけを配る。open-graph-scraper と cheerio は CommonJS で `require('parse5')`
// するので、Node 20.19 以降の require(esm) で読み込めることを、本物の ogs で OGP を取り出して確かめる。
// ogs には `html` オプションだけを渡し、fetch の経路に入らないようにする（ネットワークに出ない）。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は parse5 7.3.0 のため版のテストが RED、実装後に GREEN。

import assert from 'node:assert/strict'
import diagnosticsChannel from 'node:diagnostics_channel'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ogs from 'open-graph-scraper'

interface LockPackage {
  version: string
}

interface Lockfile {
  packages: Record<string, LockPackage>
}

const FIXED_VERSION = [8, 1, 1] as const

// <title> と <img> を og:title / og:image と別の値にして、ogs のフォールバックで
// 取り出した値と区別する
const FIXTURE_HTML =
  '<!doctype html><html><head>' +
  '<title>Fallback Title</title>' +
  '<meta property="og:title" content="Fixed Title">' +
  '<meta property="og:image" content="https://example.com/a.png">' +
  '</head><body><img src="https://example.com/fallback.png"></body></html>'

const lockfile = JSON.parse(
  readFileSync(
    new URL('../../../../package-lock.json', import.meta.url),
    'utf8',
  ),
) as Lockfile

function parse5LockEntries(): Array<[string, LockPackage]> {
  return Object.entries(lockfile.packages).filter(
    ([key]) =>
      key === 'node_modules/parse5' || key.endsWith('/node_modules/parse5'),
  )
}

function parseVersion(version: string): [number, number, number] {
  const m = version.match(/^(\d+)\.(\d+)\.(\d+)/)
  assert.ok(m, `semver として読める版である（実際: ${version}）`)
  return [Number(m![1]), Number(m![2]), Number(m![3])]
}

function isAtLeast(
  actual: readonly number[],
  minimum: readonly number[],
): boolean {
  for (let i = 0; i < minimum.length; i++) {
    if (actual[i] !== minimum[i]) return actual[i] > minimum[i]
  }
  return true
}

// --- (1) lockfile の parse5 の版 ---

test('package-lock.json: parse5 の項目が 1 つ以上ある', () => {
  // Given/When: lockfile から parse5 の項目を集める
  const entries = parse5LockEntries()
  // Then: open-graph-scraper の間接依存として parse5 が入っている
  assert.ok(entries.length > 0, 'node_modules/parse5 の項目がある')
})

test('package-lock.json: すべての parse5 が修正版 8.1.1 以上である', () => {
  // Given: lockfile の parse5 の項目すべて（ネストした node_modules も含む）
  const entries = parse5LockEntries()
  // When/Then: どの項目も GHSA-wp8c-jm64-5g84 の修正版以上である
  for (const [key, pkg] of entries) {
    assert.ok(
      isAtLeast(parseVersion(pkg.version), FIXED_VERSION),
      `${key} は 8.1.1 以上（実際: ${pkg.version}）`,
    )
  }
})

// --- (2) 本物の ogs で、parse5 が解析した HTML から OGP を取り出せること ---

test('ogs: html オプションで渡した HTML から og:title と og:image を取り出せる', async () => {
  // Given/When: 本番と同じ open-graph-scraper に固定の HTML だけを渡す
  const { error, result } = await ogs({ html: FIXTURE_HTML })
  // Then: 解析に成功し、<title> や <img> ではなく og:title と og:image の値が入る
  assert.equal(error, false)
  assert.equal(result.ogTitle, 'Fixed Title')
  assert.equal(result.ogImage?.[0]?.url, 'https://example.com/a.png')
})

test('ogs: html オプションだけで呼ぶと HTTP リクエストを作らない', async () => {
  // Given: ogs が使う undici が HTTP リクエストを作るたびに記録する
  const created: unknown[] = []
  const onCreate = (message: unknown) => {
    created.push(message)
  }
  diagnosticsChannel.subscribe('undici:request:create', onCreate)
  try {
    // When: 固定の HTML だけを渡して ogs を呼ぶ
    await ogs({ html: FIXTURE_HTML })
  } finally {
    diagnosticsChannel.unsubscribe('undici:request:create', onCreate)
  }
  // Then: ネットワークに出るリクエストは 1 件も作られない
  assert.equal(created.length, 0)
})
