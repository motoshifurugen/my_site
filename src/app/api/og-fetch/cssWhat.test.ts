// css-what の脆弱性（Issue #493 / TDD 先行）の解消を固定する回帰テスト。
//
// GHSA-4x64-245j-54h4・GHSA-2xp8-p559-r942・GHSA-9j36-46c5-8qff はどれも css-what <8.1.0 が
// 対象。css-what は open-graph-scraper > cheerio > cheerio-select / css-select の間接依存で、
// 上流が ^6.1.0 に固定しているため、package.json の overrides で 8.1.0 以上へ上げる。
//
// css-what 8.1.0 は ESM だけを配る。cheerio-select の CommonJS 版が `require('css-what')`
// するので、Node 20.19 以降の require(esm) で読み込めることも確かめる。
//
// cheerio はプロジェクトの直接の依存ではない。テストで `import 'cheerio'` すると package.json に
// ない依存を使うことになるので、本番と同じ cheerio を open-graph-scraper 経由で解決する。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は css-what 6.2.2 のため版のテストが RED、実装後に GREEN。

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'

interface LockPackage {
  version: string
}

interface Lockfile {
  packages: Record<string, LockPackage>
}

interface CheerioSelection {
  text: () => string
  length: number
}

interface Cheerio {
  load: (html: string) => (selector: string) => CheerioSelection
}

const FIXED_VERSION = [8, 1, 0] as const

const lockfile = JSON.parse(
  readFileSync(
    new URL('../../../../package-lock.json', import.meta.url),
    'utf8',
  ),
) as Lockfile

function cssWhatLockEntries(): Array<[string, LockPackage]> {
  return Object.entries(lockfile.packages).filter(
    ([key]) =>
      key === 'node_modules/css-what' || key.endsWith('/node_modules/css-what'),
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

function requireCheerioViaOpenGraphScraper(): Cheerio {
  const requireFromOgs = createRequire(
    import.meta.resolve('open-graph-scraper'),
  )
  return requireFromOgs('cheerio') as Cheerio
}

// --- (1) lockfile の css-what の版 ---

test('package-lock.json: css-what の項目が 1 つ以上ある', () => {
  // Given/When: lockfile から css-what の項目を集める
  const entries = cssWhatLockEntries()
  // Then: open-graph-scraper の間接依存として css-what が入っている
  assert.ok(entries.length > 0, 'node_modules/css-what の項目がある')
})

test('package-lock.json: すべての css-what が修正版 8.1.0 以上である', () => {
  // Given: lockfile の css-what の項目すべて（ネストした node_modules も含む）
  const entries = cssWhatLockEntries()
  // When/Then: どの項目も 3 件の GHSA の修正版以上である
  for (const [key, pkg] of entries) {
    assert.ok(
      isAtLeast(parseVersion(pkg.version), FIXED_VERSION),
      `${key} は 8.1.0 以上（実際: ${pkg.version}）`,
    )
  }
})

// --- (2) cheerio の CommonJS 版から css-what を読み込めること（require(esm)） ---

test('cheerio: require した cheerio でクラスセレクタの要素を取り出せる', () => {
  // Given: 本番と同じ cheerio を CommonJS で読み込み、HTML を load する
  const $ = requireCheerioViaOpenGraphScraper().load('<a class=x>ok</a>')
  // When: クラスセレクタで要素を選ぶ（cheerio-select → css-what の parse を通る）
  const text = $('a.x').text()
  // Then: 受け入れ条件の node -e と同じ結果になる
  assert.equal(text, 'ok')
})

test('cheerio: 属性・否定・子孫結合のセレクタでも要素を取り出せる', () => {
  // Given: 本番と同じ cheerio に、属性値と入れ子を持つ HTML を load する
  const $ = requireCheerioViaOpenGraphScraper().load(
    '<head><meta property="og:title" content="t"><meta name="x"></head>' +
      '<div><p class="a">1</p><p class="b">2</p></div>',
  )
  // When: css-what の AttributeAction・疑似クラス・結合子を使うセレクタで選ぶ
  const meta = $('head meta[property="og:title"]')
  const notA = $('div > p:not(.a)')
  // Then: どれも css-what 6 系のときと同じ要素を選ぶ
  assert.equal(meta.length, 1)
  assert.equal(notA.text(), '2')
})

test('cheerio: 文法の誤ったセレクタは例外を投げる', () => {
  // Given: 本番と同じ cheerio に HTML を load する
  const $ = requireCheerioViaOpenGraphScraper().load('<a class=x>ok</a>')
  // When/Then: css-what の parse が読めないセレクタで例外を投げる（黙って空を返さない）
  assert.throws(() => $('a[class='))
})
