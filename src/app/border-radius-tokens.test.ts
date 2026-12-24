// 角丸を 4 段（surface 12px・press 10px・tag 6px・bar 4px）と丸にまとめる
// （Issue #582 見た目の整理 1 / TDD 先行）契約を固定する回帰防止テスト。
//
// モック README「3. 角丸」は、src/app（rpg・game・yomoyo・my-kitchen を除く）の角丸を
// tailwind 7 種（rounded・rounded-sm・rounded-md・rounded-lg・rounded-xl・rounded-2xl・rounded-full）と
// CSS 直書き 8 か所で数えた。#582 はこれを 4 段のトークンと丸だけにする。
//
// 1. TSX: 本番と同じ tailwind に対象のソースを読ませ、生成される角丸のユーティリティを集める。
//    4 段のトークンと rounded-full・rounded-none のほかが生成されたら、古い角丸か任意値が残っている。
// 2. CSS: globals.css（目次）と CSS Modules を tailwind で処理し、場所ごとの border-radius を
//    README の割り当て（面・押す所・札・棒・丸）と照らす。theme() で書いても px で書いても同じ値になる。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は rounded-lg などが生成され、CSS の値も 0.3rem などのままなので RED、実装後に GREEN。

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'
import tailwindNesting from 'tailwindcss/nesting'
import config from '../../tailwind.config'

const APP_DIR = fileURLToPath(new URL('.', import.meta.url))

// README「3. 角丸」で数えなかった場所。ゲームと別アプリは独自の見た目を持つ。
const EXCLUDED_DIRS = [
  '(pages)/rpg',
  '(pages)/game',
  'components/game',
  'yomoyo',
  'my-kitchen',
]

const isExcludedDir = (relPath: string): boolean =>
  EXCLUDED_DIRS.includes(relPath) || relPath.endsWith('__testShims__')

const listSourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory())
      return isExcludedDir(relative(APP_DIR, path)) ? [] : listSourceFiles(path)
    return /\.(tsx|ts|jsx|js|mdx)$/.test(entry.name) &&
      !/\.test\.[a-z]+$/.test(entry.name)
      ? [path]
      : []
  })

// tailwind の生成した selector（`.md\:rounded-surface` など）から、variant を外したクラス名を取り出す。
// 疑似クラス（`:hover` など）は、エスケープを外す前に外す。外した後では variant の `sm:` と区別できない。
const utilityName = (selector: string): string => {
  const className = selector
    .trim()
    .replace(/^\./, '')
    .replace(/(?<!\\):[a-z-]+(\(.*\))?$/, '')
    .replace(/\\(.)/g, '$1')
  return className.slice(className.lastIndexOf(':') + 1)
}

const ALLOWED_UTILITY =
  /^rounded(-(t|r|b|l|s|e|tl|tr|br|bl|ss|se|es|ee))?-(surface|press|tag|bar|full|none)$/

// README で数えた範囲のソースから、本番と同じ設定の tailwind が生成する角丸のユーティリティ名。
const generatedRadiusUtilities = async (): Promise<Set<string>> => {
  const files = listSourceFiles(APP_DIR)
  assert.ok(files.length > 0, '対象のソースがある')
  const result = await postcss([
    tailwindcss({ ...config, content: files }),
  ]).process('@tailwind utilities;', { from: undefined })
  const names = new Set<string>()
  result.root.walkDecls(/radius/, (decl) => {
    const rule = decl.parent
    assert.ok(rule && rule.type === 'rule', 'border-radius は rule の中にある')
    for (const selector of (rule as postcss.Rule).selectors)
      names.add(utilityName(selector))
  })
  return names
}

let radiusUtilities: Set<string>
before(async () => {
  radiusUtilities = await generatedRadiusUtilities()
})

test('TSX: 4 段のトークン（surface・press・tag・bar）を画面が使う', () => {
  // Given/When: 対象のソースから生成された角丸のユーティリティ
  // Then: 面・押す所・札・棒のトークンがどれも生成されている
  for (const token of [
    'rounded-surface',
    'rounded-press',
    'rounded-tag',
    'rounded-bar',
  ])
    assert.ok(radiusUtilities.has(token), `${token} を使う画面がある`)
})

test('TSX: 4 段のトークンと丸（rounded-full）のほかの角丸を使わない', () => {
  // Given/When: 対象のソースから生成された角丸のユーティリティ
  const leftovers = [...radiusUtilities].filter(
    (name) => !ALLOWED_UTILITY.test(name),
  )
  // Then: rounded・rounded-sm/md/lg/xl/2xl や rounded-[…] の任意値が残っていない
  assert.deepEqual(
    leftovers,
    [],
    '4 段のトークンと丸のほかの角丸が生成されない',
  )
})

// 1〜4 個の値の一括指定を、左上・右上・右下・左下の 4 つにそろえる。
const toFourCorners = ([a, b = a, c = a, d = b]: number[]): number[] => [
  a,
  b,
  c,
  d,
]

// CSS の値を 4 つの角の px にする（0 と 0px、3 個と 4 個の書き方を同じに扱う）。
const cornersInPx = (value: string): number[] =>
  toFourCorners(
    value
      .trim()
      .split(/\s+/)
      .map((part) => {
        const match = part.match(/^(-?[\d.]+)(px|rem)?$/)
        assert.ok(match, `border-radius の値「${part}」を px にできる`)
        const amount = Number(match[1])
        return match[2] === 'rem' ? amount * 16 : amount
      }),
  )

const compileCss = async (relPath: string): Promise<postcss.Root> => {
  const fileUrl = new URL(`./${relPath}`, import.meta.url)
  const source = readFileSync(fileUrl, 'utf8')
  const compiled = await postcss([
    tailwindcss({ ...config, content: [{ raw: '', extension: 'html' }] }),
  ]).process(source, { from: fileURLToPath(fileUrl) })
  return (
    await postcss([tailwindNesting()]).process(compiled.css, {
      from: undefined,
    })
  ).root
}

const borderRadiusOf = (root: postcss.Root, selector: string): string => {
  const values: string[] = []
  root.walkRules((rule) => {
    if (!rule.selectors.includes(selector)) return
    rule.walkDecls('border-radius', (decl) => {
      values.push(decl.value)
    })
  })
  assert.equal(values.length, 1, `「${selector}」の border-radius が 1 つある`)
  return values[0]
}

const SURFACE = [12]
const PRESS = [10]
const TAG = [6]
const BAR = [4]
const ROUND = [9999]

// README「決めた数値」の割り当て。名札の付いたコードの枠は、名札の側の角だけ丸めない。
const CSS_RADIUS: Array<{
  file: string
  selector: string
  role: string
  expected: number[]
}> = [
  {
    file: 'globals.css',
    selector: 'body .toc-link',
    role: '押す所（目次の行）',
    expected: PRESS,
  },
  {
    file: 'globals.css',
    selector: 'body .toc-list-item',
    role: '押す所（目次の項目）',
    expected: PRESS,
  },
  {
    file: 'globals.css',
    selector: 'body .toc-link::before',
    role: '丸（目次の点）',
    expected: ROUND,
  },
  {
    file: 'globals.css',
    selector: 'body .is-active-link::before',
    role: '丸（目次の今の点）',
    expected: ROUND,
  },
  {
    file: 'components/molecules/EmbedArticle.module.css',
    selector: '.embedArticle_container',
    role: '面（埋め込み）',
    expected: SURFACE,
  },
  {
    file: 'components/molecules/CodeBlock.module.css',
    selector: '.code',
    role: '押す所（コードの枠）',
    expected: PRESS,
  },
  {
    file: 'components/molecules/CodeBlock.module.css',
    selector: '.codeWithTitle',
    role: '押す所（名札の付いたコードの枠）',
    expected: [0, 10, 10, 10],
  },
  {
    file: 'components/molecules/CodeBlock.module.css',
    selector: '.title',
    role: '札（コードのファイル名）',
    expected: [6, 6, 0, 0],
  },
  {
    file: 'components/molecules/CopyButton.module.css',
    selector: '.button',
    role: '押す所（コピーのボタン）',
    expected: PRESS,
  },
  {
    file: 'components/molecules/CopyButton.module.css',
    selector: '.message',
    role: '札（コピーしたことの表示）',
    expected: TAG,
  },
  {
    file: 'components/atoms/Chip.module.css',
    selector: '.chip',
    role: '札（Chip）',
    expected: TAG,
  },
  {
    file: 'components/templates/ArticleContent.module.css',
    selector: '.articleContent code',
    role: '棒（インラインコード）',
    expected: BAR,
  },
]

for (const { file, selector, role, expected } of CSS_RADIUS) {
  test(`CSS: ${file} の ${selector} は${role}の角丸 ${expected.join(' ')}px になる`, async () => {
    // Given/When: 本番と同じ tailwind で CSS を処理する
    const root = await compileCss(file)
    // Then: その場所の border-radius が README の割り当ての値になる
    assert.deepEqual(
      cornersInPx(borderRadiusOf(root, selector)),
      toFourCorners(expected),
    )
  })
}
