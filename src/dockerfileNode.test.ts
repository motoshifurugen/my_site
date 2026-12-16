// Dockerfile の Node の major 版が、undici の engines.node の下限を下回らないことを
// 確かめるテスト（Issue #549）。
//
// #537 で undici 8 を直接の依存にした。undici 8 は Node 22.19.0 以上を求め、Node 20
// では読み込む時点で落ちる（zlib に createZstdDecompress がない）。validatePublicUrl.ts
// が undici を読むので、Node 20 のイメージでは og-fetch の API も動かない。
// いまリポジトリで Node の版を決めているのは Dockerfile の FROM だけなので、ここを見張る。
//
// 版の数字は直書きしない。undici を上げて下限が変わったら、このテストが Dockerfile の
// 更新を求める。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は Dockerfile が node:20 なので RED、node:24 にすると GREEN。

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

const readDockerfile = (): string =>
  readFileSync(join(ROOT, 'Dockerfile'), 'utf8')

const dockerfileNodeMajors = (): number[] =>
  Array.from(readDockerfile().matchAll(/^FROM\s+node:(\d+)/gm), (match) =>
    Number(match[1]),
  )

const readUndiciEnginesNode = (): string => {
  const parsed: unknown = JSON.parse(
    readFileSync(join(ROOT, 'node_modules/undici/package.json'), 'utf8'),
  )
  assert.ok(
    typeof parsed === 'object' &&
      parsed !== null &&
      'engines' in parsed &&
      typeof parsed.engines === 'object' &&
      parsed.engines !== null &&
      'node' in parsed.engines &&
      typeof parsed.engines.node === 'string',
    'node_modules/undici/package.json に文字列の engines.node があること',
  )
  return parsed.engines.node
}

const undiciMinNodeMajor = (): number => {
  const range = readUndiciEnginesNode()
  const match = /^>=\s*(\d+)\./.exec(range)
  assert.ok(
    match,
    `undici の engines.node "${range}" が ">=X.Y.Z" の形であること`,
  )
  return Number(match[1])
}

test('Dockerfile に FROM node:<major> の行がある', () => {
  // Given: リポジトリ直下の Dockerfile
  // When: FROM node:<major> の major を集める
  const majors = dockerfileNodeMajors()

  // Then: 1 件以上ある（行が消えたときに比較を素通りさせない）
  assert.ok(majors.length > 0, 'Dockerfile に FROM node:<major> の行があること')
})

test('undici の engines.node から下限の major を取り出せる', () => {
  // Given: node_modules/undici/package.json
  // When: engines.node の下限の major を取り出す
  const min = undiciMinNodeMajor()

  // Then: 正の整数になる
  assert.ok(Number.isInteger(min) && min > 0, `下限の major ${min} が正の整数`)
})

test('Dockerfile の Node の major は undici の下限以上', () => {
  // Given: Dockerfile の Node の major と、undici が求める下限の major
  const majors = dockerfileNodeMajors()
  const min = undiciMinNodeMajor()

  // When / Then: どの FROM node:<major> も下限を下回らない
  for (const major of majors) {
    assert.ok(
      major >= min,
      `Dockerfile の node:${major} は undici の下限 ${min} 未満`,
    )
  }
})
