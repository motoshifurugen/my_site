// src のテスト以外の .ts / .tsx にある eslint-disable が、どれも ` -- 理由` を持ち、
// ファイル単位で止めていないことを固定するテスト（Issue #519）。
//
// #339 でルールを設定で off にせず、その 1 行だけを理由付きで止めると決めた。
// eslintWarnings.test.ts は ErrorView しか見ないので、src 全体をここで見る。
// 判定は受け入れ条件の grep と同じく行単位でやる。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const SRC_DIR = join(ROOT, 'src')

const DIRECTIVE = 'eslint-disable'
const REASON = / -- (\S.*)$/
// JSX の {/* ... -- */} で、閉じ記号を理由と見なさないために外す
const COMMENT_END = /\*\/\}?$/
const FILE_WIDE = /eslint-disable(?!-next-line)/

interface SourceFile {
  path: string
  source: string
}

const sourceFiles = (): SourceFile[] =>
  readdirSync(SRC_DIR, { recursive: true, encoding: 'utf8' })
    .filter((path) => /\.tsx?$/.test(path) && !/\.test\./.test(path))
    .map((path) => ({
      path: join('src', path),
      source: readFileSync(join(SRC_DIR, path), 'utf8'),
    }))

interface Directive {
  path: string
  line: number
  text: string
}

const collectDirectives = ({ path, source }: SourceFile): Directive[] =>
  source
    .split('\n')
    .flatMap((text, index) =>
      text.includes(DIRECTIVE)
        ? [{ path, line: index + 1, text: text.trim() }]
        : [],
    )

const formatDirective = ({ path, line, text }: Directive): string =>
  `${path}:${line}: ${text}`

const hasReason = (text: string): boolean => {
  const match = text.match(REASON)
  return match !== null && match[1].replace(COMMENT_END, '').trim() !== ''
}

const findDirectivesWithoutReason = (file: SourceFile): string[] =>
  collectDirectives(file)
    .filter(({ text }) => !hasReason(text))
    .map(formatDirective)

const findFileWideDisables = (file: SourceFile): string[] =>
  collectDirectives(file)
    .filter(({ text }) => FILE_WIDE.test(text))
    .map(formatDirective)

test('src: テスト以外の .ts / .tsx から eslint-disable の行を 1 件以上集める', () => {
  // Given/When
  const directives = sourceFiles().flatMap(collectDirectives)
  // Then: 走査が 0 件のまま下のテストを通さない
  assert.ok(directives.length > 0, 'eslint-disable の行が 1 件も見つからない')
})

test('src: eslint-disable はどれも ` -- ` のあとに理由を書く', () => {
  // Given/When
  const violations = sourceFiles().flatMap(findDirectivesWithoutReason)
  // Then
  assert.deepEqual(
    violations,
    [],
    `理由の無い eslint-disable:\n${violations.join('\n')}`,
  )
})

test('src: ファイル単位の eslint-disable を使わない', () => {
  // Given/When
  const violations = sourceFiles().flatMap(findFileWideDisables)
  // Then
  assert.deepEqual(
    violations,
    [],
    `-next-line の付かない eslint-disable:\n${violations.join('\n')}`,
  )
})

test('理由の検出: 理由の無い行を `path:行番号: 行` の形で返す', () => {
  // Given: 理由なし、`-- ` のあとが空白、JSX の理由なし、JSX で `-- ` のあとが閉じ記号だけ
  const file: SourceFile = {
    path: 'src/example.tsx',
    source: [
      'const a = 1',
      '// eslint-disable-next-line some-rule',
      '// eslint-disable-next-line some-rule --   ',
      '{/* eslint-disable-next-line some-rule */}',
      '{/* eslint-disable-next-line some-rule -- */}',
    ].join('\n'),
  }
  // When
  const violations = findDirectivesWithoutReason(file)
  // Then
  assert.deepEqual(violations, [
    'src/example.tsx:2: // eslint-disable-next-line some-rule',
    'src/example.tsx:3: // eslint-disable-next-line some-rule --',
    'src/example.tsx:4: {/* eslint-disable-next-line some-rule */}',
    'src/example.tsx:5: {/* eslint-disable-next-line some-rule -- */}',
  ])
})

test('理由の検出: ` -- ` のあとに理由がある行は返さない', () => {
  // Given: // の形と JSX の形
  const file: SourceFile = {
    path: 'src/example.tsx',
    source: [
      '// eslint-disable-next-line some-rule -- 理由',
      '        {/* eslint-disable-next-line some-rule -- 理由 */}',
    ].join('\n'),
  }
  // When
  const violations = findDirectivesWithoutReason(file)
  // Then
  assert.deepEqual(violations, [])
})

test('ファイル単位の検出: -next-line の付かない eslint-disable を返す', () => {
  // Given
  const file: SourceFile = {
    path: 'src/example.ts',
    source: [
      '/* eslint-disable */',
      '/* eslint-disable some-rule -- 理由 */',
      'const a = 1 // eslint-disable-line some-rule -- 理由',
      '// eslint-disable-next-line some-rule -- 理由',
    ].join('\n'),
  }
  // When
  const violations = findFileWideDisables(file)
  // Then: 理由があってもファイル単位や同じ行の disable は拾い、-next-line は拾わない
  assert.deepEqual(violations, [
    'src/example.ts:1: /* eslint-disable */',
    'src/example.ts:2: /* eslint-disable some-rule -- 理由 */',
    'src/example.ts:3: const a = 1 // eslint-disable-line some-rule -- 理由',
  ])
})

test('パスの扱い: パスに eslint-disable を含んでも、理由付きの -next-line 行を返さない', () => {
  // Given: ファイル単位の検出の正規表現に一致するパス
  const file: SourceFile = {
    path: 'src/app/eslint-disable-guide/page.tsx',
    source: '// eslint-disable-next-line some-rule -- 理由',
  }
  // When
  const withoutReason = findDirectivesWithoutReason(file)
  const fileWide = findFileWideDisables(file)
  // Then: 判定は行だけを見る
  assert.deepEqual(withoutReason, [])
  assert.deepEqual(fileWide, [])
})

test('パスの扱い: パスに ` -- ` を含んでも、理由の無い行を返す', () => {
  // Given: 理由の検出の正規表現に一致するパス
  const file: SourceFile = {
    path: 'src/app/a -- b/page.tsx',
    source: '// eslint-disable-next-line some-rule',
  }
  // When
  const violations = findDirectivesWithoutReason(file)
  // Then: 判定は行だけを見る
  assert.deepEqual(violations, [
    'src/app/a -- b/page.tsx:1: // eslint-disable-next-line some-rule',
  ])
})
