// npm audit の moderate 2 件（Issue #595）の解消を固定する回帰テスト。
//
// GHSA-rfgr-cjwv-66j6 は semver >=6.0.0 <6.3.2 と <5.7.3 が対象。@babel/core や
// eslint-plugin-import などの下に 6 系、normalize-package-data と npm-run-all の下に 5 系が
// ネストして入るので、ルートの node_modules/semver だけでなくネストした項目もすべて見る。
// 5 系は 6.3.2 未満でも 5.7.3 以上なら修正版なので、major ごとに下限を分ける。
//
// GHSA-67xj-gfww-g738 は postcss-selector-parser >=4.0.0-rc.0 <6.1.6 が対象。tailwindcss と
// postcss-nested が使う。
//
// npm audit はネットワークに依存するのでここでは流さず、lockfile に書かれた版を見る。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は semver 6.3.1・5.7.2 と postcss-selector-parser 6.1.5 のため版のテストが RED、
// 実装後に GREEN。

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

interface LockPackage {
  version: string
}

interface Lockfile {
  packages: Record<string, LockPackage>
}

type Version = [number, number, number]

const SEMVER_FIXED_5 = [5, 7, 3] as const
const SEMVER_FIXED = [6, 3, 2] as const
const SELECTOR_PARSER_FIXED = [6, 1, 6] as const

const lockfile = JSON.parse(
  readFileSync(join(ROOT, 'package-lock.json'), 'utf8'),
) as Lockfile

function lockEntries(name: string): Array<[string, LockPackage]> {
  return Object.entries(lockfile.packages).filter(
    ([key]) =>
      key === `node_modules/${name}` || key.endsWith(`/node_modules/${name}`),
  )
}

function parseVersion(version: string): Version {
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

function isFixedSemver(version: Version): boolean {
  if (version[0] === 5) return isAtLeast(version, SEMVER_FIXED_5)
  return isAtLeast(version, SEMVER_FIXED)
}

// --- (1) semver（GHSA-rfgr-cjwv-66j6） ---

test('package-lock.json: semver の項目がネストした node_modules にも 1 つ以上ある', () => {
  // Given/When: lockfile から semver の項目を集める
  const entries = lockEntries('semver')
  const nested = entries.filter(([key]) => key !== 'node_modules/semver')
  // Then: 開発用ツールの下にネストした semver が入っている（ルートだけを見ていない）
  assert.ok(nested.length > 0, '*/node_modules/semver の項目がある')
})

test('package-lock.json: すべての semver が 6.3.2 以上、または 5 系の 5.7.3 以上である', () => {
  // Given: lockfile の semver の項目すべて（ルートとネストした node_modules）
  const entries = lockEntries('semver')
  // When/Then: 5 系は 5.7.3 以上、それ以外は 6.3.2 以上（4 系以下は不合格）
  for (const [key, pkg] of entries) {
    assert.ok(
      isFixedSemver(parseVersion(pkg.version)),
      `${key} は 6.3.2 以上か 5.7.3 以上の 5 系（実際: ${pkg.version}）`,
    )
  }
})

// --- (2) postcss-selector-parser（GHSA-67xj-gfww-g738） ---

test('package-lock.json: postcss-selector-parser の項目が 1 つ以上ある', () => {
  // Given/When: lockfile から postcss-selector-parser の項目を集める
  const entries = lockEntries('postcss-selector-parser')
  // Then: tailwindcss と postcss-nested の依存として入っている
  assert.ok(
    entries.length > 0,
    'node_modules/postcss-selector-parser の項目がある',
  )
})

test('package-lock.json: すべての postcss-selector-parser が 6.1.6 以上である', () => {
  // Given: lockfile の postcss-selector-parser の項目すべて
  const entries = lockEntries('postcss-selector-parser')
  // When/Then: どの項目も修正版 6.1.6 以上である
  for (const [key, pkg] of entries) {
    assert.ok(
      isAtLeast(parseVersion(pkg.version), SELECTOR_PARSER_FIXED),
      `${key} は 6.1.6 以上（実際: ${pkg.version}）`,
    )
  }
})
