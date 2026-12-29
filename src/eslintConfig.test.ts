// react-hooks v7 の 3 ルールを eslint-config-next の既定（error）に戻したことを固定する
// テスト（Issue #286）。
//
// #173 で 3 ルールを warn に下げ、既存コードの 17 か所を #286 で直した。CI は lint を
// 実行しないので、warn への逆戻りと、直した場所での再発をここで止める。
//
// tailwindcss の 2 ルールを warn から error に上げたことも固定する（Issue #328）。
//
// react-hooks/exhaustive-deps を warn から error に上げたことも固定する（Issue #331）。
//
// tailwindcss/no-custom-classname を warn から error に上げたことも固定する（Issue #335）。
//
// src の下の .mjs を lint の対象に戻し、直下の設定ファイルだけを外していることも固定する
// （Issue #562）。
//
// テストが src の下に書き出す一時 .mjs（.*.test-build.mjs、.*.test-mock.mjs、
// .*.pageserver-build.mjs）を lint の対象から外していることも固定する（Issue #634）。
// 途中で止まった実行のあとに残っても、lint とこのテストを落とさないようにするため。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import { ESLint, type Linter } from 'eslint'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

const RULES = [
  'react-hooks/set-state-in-effect',
  'react-hooks/immutability',
  'react-hooks/set-state-in-render',
] as const

type Rule = (typeof RULES)[number]

// RULES と分けるのは、RULES を「設定で上書きしない」前提のテストが使っているため。
// この 3 ルールは eslint.config.mjs で error に上書きする。
const TAILWIND_RULES = [
  'tailwindcss/classnames-order',
  'tailwindcss/enforces-shorthand',
  'tailwindcss/no-custom-classname',
] as const

type TailwindRule = (typeof TAILWIND_RULES)[number]

// RULES と分けるのは、RULES を「設定で上書きしない」前提のテストが使っているため。
// このルールは eslint.config.mjs で error に上書きする。
const HOOKS_ERROR_RULES = ['react-hooks/exhaustive-deps'] as const

type HooksErrorRule = (typeof HOOKS_ERROR_RULES)[number]

const ERROR = 2

// #286 で直したファイルと、直すために足した共有 hook。
const FIXED_FILES = [
  'src/app/(pages)/_tanka/page.tsx',
  'src/app/(pages)/rpg/components/ChapterPlayer.tsx',
  'src/app/components/atoms/ParticlesBackground.tsx',
  'src/app/components/atoms/SketchCloud.tsx',
  'src/app/components/atoms/SketchNight.tsx',
  'src/app/components/game/Result.tsx',
  'src/app/components/molecules/TankaCard.tsx',
  'src/app/components/organisms/ThemeSwitch.tsx',
  'src/app/components/templates/Header.tsx',
  'src/i18n/context.tsx',
  'src/app/hooks/useIsDarkMode.ts',
  'src/app/hooks/useLocalStorageValue.ts',
]

// lintText に渡す仮のパス。ファイルは作らない。
const PROBE_PATH = 'src/app/components/atoms/__RuleProbe__.tsx'

// 各ルールが必ず指摘するコード。指摘 0 件のテストが空振りしていないことを確かめる。
const VIOLATIONS: Record<Rule, string> = {
  'react-hooks/set-state-in-effect': `import { useEffect, useState } from 'react'
export function Probe() {
  const [value, setValue] = useState(0)
  useEffect(() => {
    setValue(1)
  }, [])
  return <p>{value}</p>
}
`,
  'react-hooks/immutability': `import { useMemo } from 'react'
export function Probe() {
  const handleClick = useMemo(() => {
    let timeoutId: number | undefined
    return () => {
      clearTimeout(timeoutId)
      timeoutId = window.setTimeout(() => {}, 100)
    }
  }, [])
  return <button onClick={handleClick}>probe</button>
}
`,
  'react-hooks/set-state-in-render': `import { useState } from 'react'
export function Probe() {
  const [value, setValue] = useState(0)
  setValue(1)
  return <p>{value}</p>
}
`,
}

const TAILWIND_VIOLATIONS: Record<TailwindRule, string> = {
  'tailwindcss/classnames-order': `export function Probe() {
  return <p className="p-2 flex">probe</p>
}
`,
  'tailwindcss/enforces-shorthand': `export function Probe() {
  return <p className="h-4 w-4">probe</p>
}
`,
  // #335 で消した gray-数字 と同じ形。tailwind.config.ts に段階色が無いので CSS を生まない。
  'tailwindcss/no-custom-classname': `export function Probe() {
  return <p className="text-gray-500">probe</p>
}
`,
}

// Result.tsx:98 の score-spinner は CSS の定義が無いが、#335 でクラス名を残して whitelist に足した。
const WHITELISTED_CUSTOM_CLASS = `export function Probe() {
  return <p className="score-spinner">probe</p>
}
`

const HOOKS_ERROR_VIOLATIONS: Record<HooksErrorRule, string> = {
  'react-hooks/exhaustive-deps': `import { useEffect } from 'react'
export function Probe({ value }: { value: number }) {
  useEffect(() => {
    console.log(value)
  }, [])
  return <p>{value}</p>
}
`,
}

const PROBES: Record<Rule | TailwindRule | HooksErrorRule, string> = {
  ...VIOLATIONS,
  ...TAILWIND_VIOLATIONS,
  ...HOOKS_ERROR_VIOLATIONS,
}

const eslint = new ESLint({ cwd: ROOT })

const severityOf = (
  entry: Linter.RuleEntry | undefined,
): number | undefined => {
  if (entry === undefined) return undefined
  const level = Array.isArray(entry) ? entry[0] : entry
  if (level === 'error') return 2
  if (level === 'warn') return 1
  if (level === 'off') return 0
  return level
}

const severitiesIn = async (
  file: string,
  rules: readonly string[],
): Promise<[string, number | undefined][]> => {
  const config = await eslint.calculateConfigForFile(file)
  return rules.map((rule) => [rule, severityOf(config.rules?.[rule])])
}

const allError = (rules: readonly string[]): [string, number][] =>
  rules.map((rule) => [rule, ERROR])

const isTargetRule = (ruleId: string | null): boolean =>
  ruleId !== null && (RULES as readonly string[]).includes(ruleId)

let fixedFilesResults: Promise<ESLint.LintResult[]> | undefined
const lintFixedFiles = (): Promise<ESLint.LintResult[]> => {
  fixedFilesResults ??= eslint.lintFiles(FIXED_FILES)
  return fixedFilesResults
}

test('eslint.config.mjs: 3 ルールの重大度を上書きしていない', () => {
  // Given
  const config = readFileSync(
    new URL('../eslint.config.mjs', import.meta.url),
    'utf8',
  )
  // When
  const mentioned = RULES.filter((rule) => config.includes(rule))
  // Then: 既定の設定をそのまま使う
  assert.deepEqual(mentioned, [])
})

for (const file of FIXED_FILES) {
  test(`eslint: ${file} で 3 ルールが error になっている`, async () => {
    // Given/When
    const severities = await severitiesIn(file, RULES)
    // Then
    assert.deepEqual(severities, allError(RULES))
  })
}

test('eslint: src/app/page.tsx で tailwindcss の 3 ルールが error になっている', async () => {
  // Given/When
  const severities = await severitiesIn('src/app/page.tsx', TAILWIND_RULES)
  // Then
  assert.deepEqual(severities, allError(TAILWIND_RULES))
})

test('eslint: src/app/components/game/Player.tsx で react-hooks/exhaustive-deps が error になっている', async () => {
  // Given/When
  const severities = await severitiesIn(
    'src/app/components/game/Player.tsx',
    HOOKS_ERROR_RULES,
  )
  // Then
  assert.deepEqual(severities, allError(HOOKS_ERROR_RULES))
})

for (const [rule, code] of Object.entries(PROBES)) {
  test(`eslint: ${rule} は違反するコードを error で指摘する`, async () => {
    // Given: ループ変数の code（そのルールが必ず指摘するコード）
    // When
    const [result] = await eslint.lintText(code, { filePath: PROBE_PATH })
    const reported = result.messages.filter(
      (message) => message.ruleId === rule,
    )
    // Then
    assert.ok(reported.length > 0, `${rule} の指摘が無い`)
    assert.ok(reported.every((message) => message.severity === ERROR))
  })
}

test('eslint: whitelist の score-spinner は tailwindcss/no-custom-classname で指摘されない', async () => {
  // Given: WHITELISTED_CUSTOM_CLASS（score-spinner だけを持つコード）
  // When
  const [result] = await eslint.lintText(WHITELISTED_CUSTOM_CLASS, {
    filePath: PROBE_PATH,
  })
  const reported = result.messages.filter(
    (message) => message.ruleId === 'tailwindcss/no-custom-classname',
  )
  // Then
  assert.deepEqual(reported, [])
})

test('eslint: #286 で直したファイルは構文エラーなく lint できる', async () => {
  // Given/When
  const results = await lintFixedFiles()
  const fatal = results.flatMap((result) =>
    result.messages
      .filter((message) => message.fatal)
      .map(
        (message) => `${result.filePath}:${message.line} ${message.message}`,
      ),
  )
  // Then: 解析に失敗してルールが走らない、という空振りがない
  assert.deepEqual(fatal, [])
})

test('eslint: #286 で直したファイルに 3 ルールの指摘が無い', async () => {
  // Given/When
  const results = await lintFixedFiles()
  const reported = results.flatMap((result) =>
    result.messages
      .filter((message) => isTargetRule(message.ruleId))
      .map((message) => `${result.filePath}:${message.line} ${message.ruleId}`),
  )
  // Then
  assert.deepEqual(reported, [])
})

// テストが実行中に書き出し、after フックで消す一時 .mjs の名前。途中で止まった実行のあとに残る。
const TEST_TEMP_MJS_NAME =
  /^\..*\.(test-build|test-mock|pageserver-build)\.mjs$/

// `find src -name '*.mjs'` から、テストの一時 .mjs を外した一覧。.mjs が増えても自動で対象に入る。
const SRC_MJS_FILES = readdirSync(join(ROOT, 'src'), {
  recursive: true,
  encoding: 'utf8',
})
  .filter((entry) => entry.endsWith('.mjs'))
  .filter((entry) => !TEST_TEMP_MJS_NAME.test(basename(entry)))
  .map((entry) => join('src', entry))
  .sort()

const ROOT_CONFIG_FILES = [
  'eslint.config.mjs',
  'next.config.mjs',
  'postcss.config.mjs',
]

// 直下の設定ファイルと同じ名前を src の下に置いた仮のパス。ファイルは作らない。
const NESTED_CONFIG_NAME_PROBES = ROOT_CONFIG_FILES.map((name) =>
  join('src', 'app', '__IgnoreProbe__', name),
)

// テストの一時 .mjs と同じ名前を src の下に置いた仮のパス。ファイルは作らない。
const TEST_TEMP_MJS_PROBES = [
  '.probe.test-build.mjs',
  '.probe.test-mock.mjs',
  '.getPostData.pageserver-build.mjs',
].map((name) => join('src', 'app', '__IgnoreProbe__', name))

const ignoredAmong = async (files: readonly string[]): Promise<string[]> => {
  const flags = await Promise.all(
    files.map((file) => eslint.isPathIgnored(file)),
  )
  return files.filter((_, index) => flags[index])
}

test('eslint: src の下の .mjs の一覧に Issue #562 の route.test.mjs が入っている', () => {
  // Given/When: SRC_MJS_FILES
  // Then: 走査が空振りして下のテストが素通りすることがない
  assert.ok(SRC_MJS_FILES.includes('src/app/api/tanka/route.test.mjs'))
})

test('eslint: src/app/api/tanka/route.test.mjs は ignore されない', async () => {
  // Given/When
  const ignored = await eslint.isPathIgnored('src/app/api/tanka/route.test.mjs')
  // Then
  assert.equal(ignored, false)
})

test('eslint: src の下の .mjs はどれも ignore されない', async () => {
  // Given/When
  const ignored = await ignoredAmong(SRC_MJS_FILES)
  // Then
  assert.deepEqual(ignored, [])
})

for (const file of ROOT_CONFIG_FILES) {
  test(`eslint: 直下の ${file} は ignore される`, async () => {
    // Given/When
    const ignored = await eslint.isPathIgnored(file)
    // Then
    assert.equal(ignored, true)
  })
}

test('eslint: 直下の設定ファイルと同じ名前でも src の下なら ignore されない', async () => {
  // Given/When
  const ignored = await ignoredAmong(NESTED_CONFIG_NAME_PROBES)
  // Then: 外すのは直下の設定ファイルだけ
  assert.deepEqual(ignored, [])
})

test('eslint: src の下に残ったテストの一時 .mjs は ignore される', async () => {
  // Given/When
  const ignored = await ignoredAmong(TEST_TEMP_MJS_PROBES)
  // Then: 3 つの名前のどれも lint されない
  assert.deepEqual(ignored, TEST_TEMP_MJS_PROBES)
})

test('eslint: src の下の .mjs に error も warning も無い', async () => {
  // Given/When
  const results = await eslint.lintFiles(SRC_MJS_FILES)
  const reported = results.flatMap((result) =>
    result.messages.map(
      (message) =>
        `${result.filePath}:${message.line} ${message.ruleId} ${message.message}`,
    ),
  )
  // Then: `eslint --max-warnings 0` が通る。ignore の warning もここで拾う
  assert.deepEqual(reported, [])
})
