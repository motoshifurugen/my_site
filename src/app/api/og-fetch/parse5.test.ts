// parse5 の脆弱性（Issue #594）の解消を固定する回帰テスト。
//
// GHSA-wp8c-jm64-5g84 は parse5 7.0.0 - 8.1.0 が対象。#603 で open-graph-scraper と cheerio を
// 外した後も、parse5 は rehype-katex > hast-util-from-html-isomorphic > hast-util-from-html の
// 間接依存として残るので、package.json の overrides で 8.1.1 以上に保つ。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

interface LockPackage {
  version: string
}

interface Lockfile {
  packages: Record<string, LockPackage>
}

const FIXED_VERSION = [8, 1, 1] as const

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

test('package-lock.json: parse5 の項目が 1 つ以上ある', () => {
  // Given/When: lockfile から parse5 の項目を集める
  const entries = parse5LockEntries()
  // Then: hast-util-from-html の間接依存として parse5 が入っている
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
