// npm audit の moderate 1 件（Issue #636）の解消を固定する回帰テスト。
//
// GHSA-p9q2-3w37-w9wr は minimatch >=11.0.0 <11.0.25 が対象。eslint-config-next の下の
// typescript-eslint が使う @typescript-eslint/typescript-estree に、11 系の minimatch が
// ネストして入る。同じ lockfile のルートには 3 系の minimatch もあるが、3 系は対象外なので
// 不合格にしない。11 系だけ 11.0.25 以上かを見る。
//
// npm audit はネットワークに依存するのでここでは流さず、lockfile に書かれた版を見る。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は typescript-estree の下の minimatch が 11.0.10 のため版のテストが RED、
// `npm audit fix` の後に GREEN。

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

const AFFECTED_MAJOR = 11
const MINIMATCH_FIXED = [11, 0, 25] as const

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

test('package-lock.json: 11 系の minimatch の項目がネストした node_modules に 1 つ以上ある', () => {
  // Given/When: lockfile からネストした minimatch のうち 11 系の項目を集める
  const nested = lockEntries('minimatch').filter(
    ([key, pkg]) =>
      key !== 'node_modules/minimatch' &&
      parseVersion(pkg.version)[0] === AFFECTED_MAJOR,
  )
  // Then: typescript-estree などの下に 11 系が入っている（対象の項目を見落としていない）
  assert.ok(nested.length > 0, '*/node_modules/minimatch に 11 系の項目がある')
})

test('package-lock.json: 11 系の minimatch はすべて 11.0.25 以上である', () => {
  // Given: lockfile の minimatch の項目すべて（ルートとネストした node_modules）
  const entries = lockEntries('minimatch')
  // When/Then: 11 系はどれも修正版 11.0.25 以上である（11 系以外は影響範囲の外）
  for (const [key, pkg] of entries) {
    const version = parseVersion(pkg.version)
    if (version[0] !== AFFECTED_MAJOR) continue
    assert.ok(
      isAtLeast(version, MINIMATCH_FIXED),
      `${key} は 11.0.25 以上（実際: ${pkg.version}）`,
    )
  }
})
