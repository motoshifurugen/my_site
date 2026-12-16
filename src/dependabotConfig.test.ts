// .github/dependabot.yml の npm groups に @fontsource 系の group があることを固定するテスト
// （Issue #551）。
//
// dependabot は @fontsource のパッチ更新を同じ日にパッケージごとの PR で出していた
// （#545〜#548）。@fontsource/* と @fontsource-variable/* を 1 つの group の patterns に
// 書き、今後は 1 本の PR で届くようにする。
// 2 つの pattern が別々の group に入ると PR がまた 2 本に割れるので、同じ group にあることを
// 確かめる。
//
// YAML パーサーは使わない。yaml と js-yaml は推移依存で package.json に書いていないため、
// import すると src/directDependencies.test.ts が防いでいる「宣言していない依存」を作る。
// 行のインデントで npm の groups を切り出して読む。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

const FONTSOURCE_PATTERNS = ['@fontsource/*', '@fontsource-variable/*']

const readDependabotYml = (): string[] =>
  readFileSync(join(ROOT, '.github', 'dependabot.yml'), 'utf8').split('\n')

const indentOf = (line: string): number => line.length - line.trimStart().length

const isContentLine = (line: string): boolean => {
  const trimmed = line.trim()
  return trimmed !== '' && !trimmed.startsWith('#')
}

const unquote = (value: string): string => value.replace(/^'(.*)'$/, '$1')

const extractNpmUpdateLines = (lines: string[]): string[] => {
  const start = lines.findIndex((line) =>
    /^\s*- package-ecosystem: 'npm'\s*$/.test(line),
  )
  assert.notEqual(start, -1, "package-ecosystem: 'npm' の項目があること")
  const rest = lines.slice(start + 1)
  const next = rest.findIndex((line) => /^\s*- package-ecosystem:/.test(line))
  return next === -1 ? rest : rest.slice(0, next)
}

// exclude-patterns や update-types の下の `- ` 行まで拾うと、pattern を exclude-patterns へ
// 移しても pass してしまうので、patterns キーの下の項目だけを集める。
const parseNpmGroupPatterns = (lines: string[]): Map<string, string[]> => {
  const npmLines = extractNpmUpdateLines(lines)
  const groupsIndex = npmLines.findIndex((line) => /^\s*groups:\s*$/.test(line))
  assert.notEqual(groupsIndex, -1, 'npm の項目に groups: があること')
  const groupsIndent = indentOf(npmLines[groupsIndex])
  const groupIndent = groupsIndent + 2
  const keyIndent = groupIndent + 2

  const groups = new Map<string, string[]>()
  let patterns: string[] | undefined
  let key: string | undefined
  for (const line of npmLines.slice(groupsIndex + 1)) {
    if (!isContentLine(line)) continue
    const indent = indentOf(line)
    const trimmed = line.trim()
    if (indent <= groupsIndent) break
    if (indent === groupIndent) {
      patterns = []
      key = undefined
      groups.set(trimmed.replace(/:$/, ''), patterns)
      continue
    }
    if (indent === keyIndent && !trimmed.startsWith('- ')) {
      key = trimmed.replace(/:.*$/, '')
      continue
    }
    if (key !== 'patterns') continue
    const item = trimmed.match(/^- (.+)$/)
    assert.ok(item && patterns, `patterns の下の行を読めること: ${line}`)
    patterns.push(unquote(item[1].trim()))
  }
  return groups
}

const loadNpmGroups = (): Map<string, string[]> =>
  parseNpmGroupPatterns(readDependabotYml())

const groupsContaining = (
  groups: Map<string, string[]>,
  pattern: string,
): string[] =>
  [...groups.entries()]
    .filter(([, values]) => values.includes(pattern))
    .map(([name]) => name)

test('npm の groups に @fontsource/* と @fontsource-variable/* が同じ group で並ぶ', () => {
  // Given: .github/dependabot.yml の npm groups
  const groups = loadNpmGroups()

  // When: @fontsource 系の 2 つの pattern を持つ group を探す
  const owners = FONTSOURCE_PATTERNS.map((pattern) =>
    groupsContaining(groups, pattern),
  )

  // Then: どちらも 1 つの group にだけあり、その group は同じ
  assert.deepEqual(owners, [['fontsource'], ['fontsource']])
})

test('fontsource group の patterns は @fontsource 系の 2 つだけ', () => {
  // Given: .github/dependabot.yml の npm groups
  const groups = loadNpmGroups()

  // When: fontsource group の patterns を取り出す
  const patterns = groups.get('fontsource')

  // Then: ほかのパッケージを巻き込まない
  assert.deepEqual(patterns, FONTSOURCE_PATTERNS)
})

test('既存の dev-dependencies と fortawesome の group は残る', () => {
  // Given: .github/dependabot.yml の npm groups
  const groups = loadNpmGroups()

  // When: group 名を並べる
  const names = [...groups.keys()]

  // Then: #551 より前の 2 つの後ろに fontsource が足されている
  assert.deepEqual(names, ['dev-dependencies', 'fortawesome', 'fontsource'])
  assert.deepEqual(groups.get('fortawesome'), ['@fortawesome/*'])
})

test('exclude-patterns と update-types の下の項目は patterns に数えない', () => {
  // Given: fontsource group の @fontsource-variable/* を exclude-patterns に移し、
  // update-types も足した npm の設定
  const lines = [
    'version: 2',
    'updates:',
    "  - package-ecosystem: 'npm'",
    '    groups:',
    '      fontsource:',
    '        patterns:',
    "          - '@fontsource/*'",
    '        exclude-patterns:',
    "          - '@fontsource-variable/*'",
    '        update-types:',
    "          - 'minor'",
    "          - 'patch'",
    "  - package-ecosystem: 'github-actions'",
    '    groups:',
    '      fontsource:',
    '        patterns:',
    "          - '@fontsource-variable/*'",
  ]

  // When: npm の groups を読む
  const groups = parseNpmGroupPatterns(lines)

  // Then: patterns の下の 1 件だけが入り、@fontsource-variable/* はどの group にも入らない
  assert.deepEqual(groups.get('fontsource'), ['@fontsource/*'])
  assert.deepEqual(groupsContaining(groups, '@fontsource-variable/*'), [])
})
