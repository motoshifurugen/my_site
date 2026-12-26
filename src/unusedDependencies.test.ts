// どこからも import していない esprima、iconv-lite、@fortawesome/free-regular-svg-icons を
// 直接の依存から外したことを固定するテスト（Issue #541）。
// あわせて、#603 で /api/og-fetch の OGP 取得を自前にし、open-graph-scraper と、その配下で
// high の脆弱性を持つ domutils を引く cheerio を依存の木から外したことも固定する。
//
// esprima は escodegen と gray-matter の js-yaml が依存として持つので、lockfile の
// node_modules/ には残ってよい。esprima・iconv-lite・free-regular-svg-icons については root に
// 書かれていないことだけを見る。devDependencies へ移すだけだと `npm ls --depth=0` に出るので、
// そちらも見る。open-graph-scraper と cheerio は lockfile のどの node_modules/ にも無いことまで見る。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は dependencies・lockfile に残っているので RED、実装後に GREEN。

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

const ESPRIMA = 'esprima'
const ICONV_LITE = 'iconv-lite'
const FREE_REGULAR = '@fortawesome/free-regular-svg-icons'
const OPEN_GRAPH_SCRAPER = 'open-graph-scraper'
const CHEERIO = 'cheerio'
const REMOVED_FROM_TREE = [OPEN_GRAPH_SCRAPER, CHEERIO]
const UNUSED = [ESPRIMA, ICONV_LITE, FREE_REGULAR, ...REMOVED_FROM_TREE]

interface LockPackage {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}

interface Lockfile {
  packages: Record<string, LockPackage>
}

interface PackageJson {
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
}

const readJson = (file: string): unknown =>
  JSON.parse(readFileSync(join(ROOT, file), 'utf8'))

const loadPackageJson = (): PackageJson => {
  const parsed = readJson('package.json')
  assert.ok(
    typeof parsed === 'object' &&
      parsed !== null &&
      'dependencies' in parsed &&
      'devDependencies' in parsed,
    'package.json に dependencies と devDependencies があること',
  )
  return parsed as PackageJson
}

const loadLockfile = (): Lockfile => readJson('package-lock.json') as Lockfile

const loadLockRoot = (): LockPackage => {
  const root = loadLockfile().packages['']
  assert.ok(root, 'package-lock.json に packages[""] があること')
  return root
}

for (const name of UNUSED) {
  test(`package.json: dependencies に ${name} が無い`, () => {
    // Given
    const { dependencies } = loadPackageJson()
    // When
    const range = dependencies[name]
    // Then
    assert.equal(range, undefined)
  })

  test(`package.json: devDependencies に ${name} が無い`, () => {
    // Given: devDependencies に移しても npm ls --depth=0 に出る
    const { devDependencies } = loadPackageJson()
    // When
    const range = devDependencies[name]
    // Then
    assert.equal(range, undefined)
  })

  test(`package-lock.json: root の dependencies に ${name} が無い`, () => {
    // Given
    const root = loadLockRoot()
    // When
    const range = root.dependencies?.[name]
    // Then
    assert.equal(range, undefined)
  })

  test(`package-lock.json: root の devDependencies に ${name} が無い`, () => {
    // Given
    const root = loadLockRoot()
    // When
    const range = root.devDependencies?.[name]
    // Then
    assert.equal(range, undefined)
  })
}

test(`package-lock.json: node_modules/${FREE_REGULAR} が無い`, () => {
  // Given: ほかに依存するパッケージが無いので、外せば lockfile からも消える
  const { packages } = loadLockfile()
  // When
  const entry = packages[`node_modules/${FREE_REGULAR}`]
  // Then
  assert.equal(entry, undefined)
})

for (const name of REMOVED_FROM_TREE) {
  test(`package-lock.json: どの node_modules/ にも ${name} が無い`, () => {
    // Given: lockfile の packages の項目すべて（ネストした node_modules も含む）
    const { packages } = loadLockfile()
    // When
    const entries = Object.keys(packages).filter(
      (key) =>
        key === `node_modules/${name}` || key.endsWith(`/node_modules/${name}`),
    )
    // Then
    assert.deepEqual(entries, [])
  })
}
