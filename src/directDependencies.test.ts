// src が直接 import する three と @tsparticles/engine を dependencies に書いたことを固定する
// テスト（Issue #503）。
//
// どちらも別のパッケージの依存として入っているだけだと、@react-three/* や @tsparticles/* を
// 上げたときに版が知らないうちに変わり、dependabot も見張らない。three は本番のゲーム画面が
// 実行時に読むので devDependencies ではなく dependencies に置く。版は lockfile に入っている
// 今の版（three 0.188.0、@tsparticles/engine 3.5.0）から動かさない。
//
// three は Issue #621 で 0.187.0 から 0.188.0 に上げた。型の @types/three も同じ版に上げるので、
// 片方だけ上がって three と型の版がずれないように、@types/three の版もここで見る。
//
// undici も直接 import しているが、Issue #502 で扱うのでここでは見ない。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

const THREE = 'three'
const ENGINE = '@tsparticles/engine'
const THREE_TYPES = '@types/three'

interface LockPackage {
  version?: string
  peer?: boolean
  dependencies?: Record<string, string>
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

const loadLockPackage = (key: string): LockPackage => {
  const lockfile = readJson('package-lock.json') as Lockfile
  const entry = lockfile.packages[key]
  assert.ok(entry, `package-lock.json に packages["${key}"] があること`)
  return entry
}

test(`package.json: dependencies.${THREE} が ^0.188.0`, () => {
  // Given
  const { dependencies } = loadPackageJson()
  // When
  const range = dependencies[THREE]
  // Then
  assert.equal(range, '^0.188.0')
})

test(`package.json: devDependencies["${THREE_TYPES}"] が ^0.188.0`, () => {
  // Given
  const { devDependencies } = loadPackageJson()
  // When
  const range = devDependencies[THREE_TYPES]
  // Then
  assert.equal(range, '^0.188.0')
})

test(`package.json: dependencies["${ENGINE}"] が ^3.5.0`, () => {
  // Given
  const { dependencies } = loadPackageJson()
  // When
  const range = dependencies[ENGINE]
  // Then
  assert.equal(range, '^3.5.0')
})

test(`package.json: ${THREE} と ${ENGINE} を devDependencies に書かない`, () => {
  // Given: 本番の画面が実行時に読むパッケージ
  const { devDependencies } = loadPackageJson()
  // When/Then
  assert.equal(devDependencies[THREE], undefined)
  assert.equal(devDependencies[ENGINE], undefined)
})

test(`package-lock.json: root の dependencies.${THREE} が ^0.188.0`, () => {
  // Given
  const root = loadLockPackage('')
  // When
  const range = root.dependencies?.[THREE]
  // Then
  assert.equal(range, '^0.188.0')
})

test(`package-lock.json: root の dependencies["${ENGINE}"] が ^3.5.0`, () => {
  // Given
  const root = loadLockPackage('')
  // When
  const range = root.dependencies?.[ENGINE]
  // Then
  assert.equal(range, '^3.5.0')
})

test(`package-lock.json: node_modules/${THREE} は 0.188.0`, () => {
  // Given
  const entry = loadLockPackage(`node_modules/${THREE}`)
  // When/Then
  assert.equal(entry.version, '0.188.0')
})

test(`package-lock.json: node_modules/${THREE_TYPES} は 0.188.0`, () => {
  // Given
  const entry = loadLockPackage(`node_modules/${THREE_TYPES}`)
  // When/Then
  assert.equal(entry.version, '0.188.0')
})

test(`package-lock.json: node_modules/${THREE} に peer が付かない`, () => {
  // Given: 直接の依存になれば npm は peer の印を外す
  const entry = loadLockPackage(`node_modules/${THREE}`)
  // When/Then
  assert.equal(entry.peer, undefined)
})

test(`package-lock.json: node_modules/${ENGINE} は 3.5.0 のまま`, () => {
  // Given
  const entry = loadLockPackage(`node_modules/${ENGINE}`)
  // When/Then
  assert.equal(entry.version, '3.5.0')
})
