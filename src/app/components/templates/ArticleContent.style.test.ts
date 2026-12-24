// 記事本文の見た目（Issue #585 見た目の整理 4 / TDD 先行）の契約を固定する単体テスト。
//
// #585 は ArticleContent.module.css の次の点を、モック（design/mocks/ui-cleanup-2026-12-16/）の
// README「観点ごとの問題」「決めた数値」に合わせる。
//   - MDX はブロックの間に "\n" の文字列ノードを置く（記事全体・引用・表・リストの子になる）。
//     そこに white-space: pre-wrap が効くと空行になるので、改行をそのまま描くのは段落
//     （段落の中の 1 行 1 文の改行を残す）とインラインコードだけにする。
//   - 段落の間は 16px・行の高さは 1.9。
//   - h2 の下の線をやめ、上 48px・下 0・20px の太字で区切る。共有と関連記事の h2 は
//     入れ子の section の中にあり、すぐ後ろの内容に上の余白がないので、下に 16px を残す。
//   - 空行がなくなっても詰まらないよう、リストの上下 16px、本文の h3 の上 32px、引用の上下 16px。
//     h3 の余白は /blog 一覧（同じ .articleContent の中の「カテゴリ」の h3）に効かせない。
//   - 引用の左の棒をやめ、灰色の面（#F6F6F6・角丸 10px・内側 16px）にする。
//
// CSS の文字列ではなく、本番と同じ tailwind（theme() を解決）と nesting で処理した CSS を読む。
// CSS Modules の :global(…) はテストでは処理されないので、セレクタから外して比べる。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は記事全体・引用・表に pre-wrap があり、h2 に線と 2.3em の余白があるため RED、実装後に GREEN。

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'
import tailwindNesting from 'tailwindcss/nesting'
import config from '../../../../tailwind.config'

const CSS_URL = new URL('./ArticleContent.module.css', import.meta.url)

const compileCss = async (fileUrl: URL): Promise<postcss.Root> => {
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

interface FlatRule {
  selector: string
  inMedia: boolean
  decls: postcss.Declaration[]
}

// `:global(.dark) .articleContent  h2` → `.dark .articleContent h2`
const normalizeSelector = (selector: string): string =>
  selector
    .replace(/:global\(([^)]+)\)/g, '$1')
    .replace(/\s*([>+~])\s*/g, ' $1 ')
    .replace(/\s+/g, ' ')
    .trim()

const flattenRules = (root: postcss.Root): FlatRule[] => {
  const rules: FlatRule[] = []
  root.walkRules((rule) => {
    let inMedia = false
    for (
      let node = rule.parent;
      node && node.type !== 'root';
      node = node.parent
    )
      if (node.type === 'atrule') inMedia = true
    const decls = rule.nodes.filter(
      (node): node is postcss.Declaration => node.type === 'decl',
    )
    for (const selector of rule.selectors)
      rules.push({ selector: normalizeSelector(selector), inMedia, decls })
  })
  return rules
}

// 幅の条件のないルールのうち、指定したセレクタの宣言を書いた順に並べる。
// 後ろのセレクタほど詳細度が高い前提で渡す（例: h2 → section h2）。
const declsOf = (
  rules: FlatRule[],
  ...selectors: string[]
): postcss.Declaration[] =>
  selectors.flatMap((selector) =>
    rules
      .filter((rule) => !rule.inMedia && rule.selector === selector)
      .flatMap((rule) => rule.decls),
  )

const lastValue = (
  decls: postcss.Declaration[],
  pick: (decl: postcss.Declaration) => string | undefined,
): string | undefined =>
  decls.reduce<string | undefined>(
    (found, decl) => pick(decl) ?? found,
    undefined,
  )

type Side = 'top' | 'right' | 'bottom' | 'left'

const sideOfShorthand = (value: string, side: Side): string => {
  const [top, right = top, bottom = top, left = right] = value
    .trim()
    .split(/\s+/)
  return { top, right, bottom, left }[side]
}

const boxValue = (
  decls: postcss.Declaration[],
  box: 'margin' | 'padding',
  side: Side,
): string | undefined =>
  lastValue(decls, (decl) => {
    if (decl.prop === `${box}-${side}`) return decl.value
    if (decl.prop === box) return sideOfShorthand(decl.value, side)
    if ((side === 'top' || side === 'bottom') && decl.prop === `${box}-block`) {
      const [start, end = start] = decl.value.trim().split(/\s+/)
      return side === 'top' ? start : end
    }
    return undefined
  })

const toPx = (value: string | undefined, label: string): number => {
  assert.ok(value !== undefined, `${label} を決める宣言がある`)
  const match = value
    .replace(/\s*!important$/, '')
    .match(/^(-?[\d.]+)(px|rem)?$/)
  assert.ok(match, `${label} の値「${value}」を px にできる`)
  const amount = Number(match[1])
  assert.ok(
    match[2] !== undefined || amount === 0,
    `${label} の値「${value}」に単位がある`,
  )
  return match[2] === 'rem' ? amount * 16 : amount
}

const boxPx = (
  decls: postcss.Declaration[],
  box: 'margin' | 'padding',
  side: Side,
  label: string,
): number => toPx(boxValue(decls, box, side), `${label} の ${box}-${side}`)

const propValue = (
  decls: postcss.Declaration[],
  prop: string,
): string | undefined =>
  lastValue(decls, (decl) => (decl.prop === prop ? decl.value : undefined))

const backgroundOf = (decls: postcss.Declaration[]): string | undefined =>
  lastValue(decls, (decl) =>
    decl.prop === 'background' || decl.prop === 'background-color'
      ? decl.value.trim().toUpperCase()
      : undefined,
  )

// セレクタの最後の要素が、指定したタグを指すか（`.dark .articleContent blockquote blockquote` も含む）。
const targetsTag = (selector: string, tag: string): boolean => {
  const last = selector.split(/[\s>+~]+/).pop() ?? ''
  return new RegExp(`^${tag}(?![\\w-])`).test(last)
}

// 線を引く border 系の宣言（角丸と border-collapse は線ではない。none と 0 は線を引かない）。
const drawnBorders = (rule: FlatRule): string[] =>
  rule.decls
    .filter(
      (decl) =>
        /^border(-|$)/.test(decl.prop) &&
        !/radius|collapse|spacing/.test(decl.prop) &&
        !/^(none|0(px)?|hidden)$/.test(decl.value.trim()),
    )
    .map((decl) => `${rule.selector} { ${decl.prop}: ${decl.value} }`)

const PRESERVES_LINE_BREAKS = /^(pre|pre-wrap|pre-line|break-spaces)$/

const MAIN_WHITE = '#F6F6F6'
const NIGHT_BLACK = '#2E2E3F'
const NIGHT_GRAY = '#4B4B5A'
const WHITE = '#FFFFFF'

let rules: FlatRule[]
before(async () => {
  rules = flattenRules(await compileCss(CSS_URL))
})

// ------------------------------------------------------------------
// MDX の改行で空行を作らない
// ------------------------------------------------------------------
test('ArticleContent.module.css: 改行をそのまま描くのは段落とインラインコードだけにする（記事全体・引用・表は空行を作らない）', () => {
  // Given/When: 改行をそのまま描く white-space を持つルールを集める
  const preserving = rules
    .filter(
      (rule) =>
        !['.articleParagraph', '.articleContent code'].includes(rule.selector),
    )
    .flatMap((rule) =>
      rule.decls
        .filter(
          (decl) =>
            decl.prop === 'white-space' &&
            PRESERVES_LINE_BREAKS.test(
              decl.value.replace(/\s*!important$/, '').trim(),
            ),
        )
        .map((decl) => `${rule.selector} { white-space: ${decl.value} }`),
    )
  // Then: ブロックの間の "\n" を子に持つ記事全体・引用・表・h2 などには付けない
  assert.deepEqual(preserving, [])
})

test('ArticleContent.module.css: 段落の中の改行（1 行 1 文）は改行として残す', () => {
  // Given/When: 段落（MDX の p を置き換えた div）の white-space
  // Then: pre-wrap のままで、「…動作していませんでした。\n調べてみると」は 2 行で描かれる
  assert.equal(
    propValue(declsOf(rules, '.articleParagraph'), 'white-space'),
    'pre-wrap',
  )
})

test('ArticleContent.module.css: インラインコードは折り返さずに 1 行で描く', () => {
  // Given/When: 記事の中の code の white-space
  // Then: pre のまま（記事全体の pre-wrap をやめても、インラインコードの描き方は変えない）
  assert.equal(
    propValue(declsOf(rules, '.articleContent code'), 'white-space'),
    'pre',
  )
})

// ------------------------------------------------------------------
// 段落
// ------------------------------------------------------------------
test('ArticleContent.module.css: 段落の間は上下 16px にする', () => {
  // Given: 段落のルール
  const decls = declsOf(rules, '.articleParagraph')
  // Then: 上下とも 16px
  assert.equal(boxPx(decls, 'margin', 'top', '.articleParagraph'), 16)
  assert.equal(boxPx(decls, 'margin', 'bottom', '.articleParagraph'), 16)
})

test('ArticleContent.module.css: 段落の行の高さは 1.9 にする', () => {
  // Given/When: 段落の line-height
  const value = propValue(declsOf(rules, '.articleParagraph'), 'line-height')
  // Then: 単位のない 1.9 ちょうど
  assert.equal(value, '1.9')
})

// ------------------------------------------------------------------
// h2
// ------------------------------------------------------------------
test('ArticleContent.module.css: h2 の下の線を、ライトでもダークでも引かない', () => {
  // Given/When: h2 を指すすべてのルール（.dark の付いたもの、幅の条件の中のものを含む）
  const borders = rules
    .filter((rule) => targetsTag(rule.selector, 'h2'))
    .flatMap(drawnBorders)
  // Then: 線を引く border の宣言がない
  assert.deepEqual(borders, [])
})

test('ArticleContent.module.css: 記事の h2 は上 48px・下 0（padding も 0）で区切る', () => {
  // Given: 記事の h2 のルール
  const decls = declsOf(rules, '.articleContent h2')
  // Then: 上の余白 48px、下の余白 0、下の内側 0
  assert.equal(boxPx(decls, 'margin', 'top', '.articleContent h2'), 48)
  assert.equal(boxPx(decls, 'margin', 'bottom', '.articleContent h2'), 0)
  assert.equal(boxPx(decls, 'padding', 'bottom', '.articleContent h2'), 0)
})

test('ArticleContent.module.css: 記事の h2 は 20px の太字にする', () => {
  // Given: 記事の h2 のルール
  const decls = declsOf(rules, '.articleContent h2')
  // Then: 20px で、太さは 700
  assert.equal(
    toPx(propValue(decls, 'font-size'), '.articleContent h2 の font-size'),
    20,
  )
  assert.match(propValue(decls, 'font-weight') ?? '', /^(700|bold)$/)
})

test('ArticleContent.module.css: h2 の大きさと余白を画面の幅で変えない', () => {
  // Given/When: 幅の条件（@media）の中で h2 を指すルール
  const inMedia = rules
    .filter((rule) => rule.inMedia && targetsTag(rule.selector, 'h2'))
    .map((rule) => rule.selector)
  // Then: ない（スマホでも PC でも 20px・上 48px・下 0）
  assert.deepEqual(inMedia, [])
})

test('ArticleContent.module.css: 共有と関連記事の h2 は、上 48px のまま、下に 16px を残す', () => {
  // Given: 入れ子の section の中の h2 に効く宣言（記事の h2 → section の中の h2 の順に詳細度が上がる）
  const decls = declsOf(
    rules,
    '.articleContent h2',
    '.articleContent section h2',
  )
  // Then: 上は記事の h2 と同じ 48px、下は見出しと内容が接しないよう 16px
  assert.equal(boxPx(decls, 'margin', 'top', '.articleContent section h2'), 48)
  assert.equal(
    boxPx(decls, 'margin', 'bottom', '.articleContent section h2'),
    16,
  )
})

// ------------------------------------------------------------------
// 空行に頼らないブロックの間
// ------------------------------------------------------------------
for (const list of ['ol', 'ul']) {
  test(`ArticleContent.module.css: ${list} の上下を 16px 空け、左の 20px は変えない`, () => {
    // Given: 記事の中の ${list} に効く宣言（共通のルール → ${list} だけのルールの順）
    const decls = declsOf(rules, `.articleContent ${list}`)
    const label = `.articleContent ${list}`
    // Then: 上下 16px。margin の一括指定で左の 20px を消さない
    assert.equal(boxPx(decls, 'margin', 'top', label), 16)
    assert.equal(boxPx(decls, 'margin', 'bottom', label), 16)
    assert.equal(boxPx(decls, 'margin', 'left', label), 20)
  })
}

test('ArticleContent.module.css: 記事本文（.target-toc の中）の h3 の上を 32px 空ける', () => {
  // Given: 記事本文の h3 のルール
  const decls = declsOf(rules, '.articleContent .target-toc h3')
  // Then: 上 32px
  assert.equal(
    boxPx(decls, 'margin', 'top', '.articleContent .target-toc h3'),
    32,
  )
})

test('ArticleContent.module.css: .target-toc の外の h3（/blog 一覧の「カテゴリ」）には余白を付けない', () => {
  // Given/When: h3 を指し、.target-toc を含まないルールの margin
  const margins = rules
    .filter(
      (rule) =>
        targetsTag(rule.selector, 'h3') &&
        !rule.selector.includes('.target-toc'),
    )
    .flatMap((rule) =>
      rule.decls
        .filter((decl) => /^margin(-|$)/.test(decl.prop))
        .map((decl) => `${rule.selector} { ${decl.prop}: ${decl.value} }`),
    )
  // Then: ない
  assert.deepEqual(margins, [])
})

// ------------------------------------------------------------------
// 引用
// ------------------------------------------------------------------
test('ArticleContent.module.css: 引用の左の棒を、ライト・ダーク・入れ子のどれにも引かない', () => {
  // Given/When: blockquote を指すすべてのルール
  const borders = rules
    .filter((rule) => targetsTag(rule.selector, 'blockquote'))
    .flatMap(drawnBorders)
  // Then: 線を引く border の宣言がない
  assert.deepEqual(borders, [])
})

test('ArticleContent.module.css: 引用を灰色（#F6F6F6）・角丸 10px・内側 16px の面にする', () => {
  // Given: 記事の引用のルール
  const decls = declsOf(rules, '.articleContent blockquote')
  const label = '.articleContent blockquote'
  // Then: 背景は白の上の灰色、角丸は押す所の 10px、内側は 4 辺とも 16px
  assert.equal(backgroundOf(decls), MAIN_WHITE)
  assert.equal(
    toPx(propValue(decls, 'border-radius'), `${label} の border-radius`),
    10,
  )
  for (const side of ['top', 'right', 'bottom', 'left'] as const)
    assert.equal(boxPx(decls, 'padding', side, label), 16)
})

test('ArticleContent.module.css: 引用の上下を 16px 空ける', () => {
  // Given: 記事の引用のルール
  const decls = declsOf(rules, '.articleContent blockquote')
  // Then: 上下 16px
  assert.equal(boxPx(decls, 'margin', 'top', '.articleContent blockquote'), 16)
  assert.equal(
    boxPx(decls, 'margin', 'bottom', '.articleContent blockquote'),
    16,
  )
})

test('ArticleContent.module.css: 引用の中の最初と最後の要素は、面の内側 16px に余白を足さない', () => {
  // Given: 引用の中の最初の子と最後の子のルール（段落の上下 16px を打ち消す）
  const first = declsOf(rules, '.articleContent blockquote > :first-child')
  const last = declsOf(rules, '.articleContent blockquote > :last-child')
  // Then: 最初の子の上と最後の子の下は 0
  assert.equal(
    boxPx(first, 'margin', 'top', '.articleContent blockquote > :first-child'),
    0,
  )
  assert.equal(
    boxPx(last, 'margin', 'bottom', '.articleContent blockquote > :last-child'),
    0,
  )
})

test('ArticleContent.module.css: ダークの引用の面は night-black（#2E2E3F）にする', () => {
  // Given/When: ダークの引用のルール
  // Then: 共有・関連記事の面と同じ night-black
  assert.equal(
    backgroundOf(declsOf(rules, '.dark .articleContent blockquote')),
    NIGHT_BLACK,
  )
})

test('ArticleContent.module.css: 入れ子の引用の面は、灰色の上なので白にする', () => {
  // Given/When: 入れ子の引用のルール
  // Then: ライトは白、ダークは night-gray
  assert.equal(
    backgroundOf(declsOf(rules, '.articleContent blockquote blockquote')),
    WHITE,
  )
  assert.equal(
    backgroundOf(declsOf(rules, '.dark .articleContent blockquote blockquote')),
    NIGHT_GRAY,
  )
})
