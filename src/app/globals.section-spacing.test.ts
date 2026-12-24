// section の縦の余白と、section の中の h2 の上の余白（Issue #582 見た目の整理 1 / TDD 先行）の
// 契約を固定する単体テスト。
//
// #582 は globals.css の section の余白（スマホ 48px・PC 64px）を、section が入れ子になっても
// 1 回だけ効くようにする。いまは /blog（ArticleList の section > ChannelLinks の section）と
// 記事（page の section > ArticleShare・RelatedArticles の section）で 48px が 2 回足される。
// また section の中の h2 に付く my-8 をやめ、見出しの上の余白が section の余白に足されない
// ようにする。左右の余白（px-4）は画面ごとの直しにあたるので変えない。
//
// globals.css の文字列ではなく、本番と同じ tailwind で処理した CSS を入れ子をほどいて読み、
// 要素の祖先の並びと画面の幅から、どの宣言が勝つかを詳細度と順で求める。
// 求められない書き方（> や :not() など）が section・h2 の余白に使われたら、黙って外さず失敗させる。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は入れ子の section にも 48px/64px が付き、h2 の上に 2rem が付くため RED、実装後に GREEN。

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { before, test } from 'node:test'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'
import tailwindNesting from 'tailwindcss/nesting'
import config from '../../tailwind.config'

const GLOBALS_PATH = new URL('./globals.css', import.meta.url)

interface FlatDeclaration {
  tags: string[]
  minWidth: number
  prop: string
  value: string
  important: boolean
  order: number
}

const SIDES = ['top', 'right', 'bottom', 'left'] as const
type Side = (typeof SIDES)[number]
type BoxProperty = 'padding' | 'margin'

// 1〜4 個の値の一括指定から、指定した辺の値を取り出す。
const sideOfShorthand = (value: string, side: Side): string => {
  const parts = value.trim().split(/\s+/)
  const [top, right = top, bottom = top, left = right] = parts
  return { top, right, bottom, left }[side]
}

// padding-top などの値を決める宣言と、その宣言から辺の値を取り出す方法。
const valueFor = (
  decl: FlatDeclaration,
  box: BoxProperty,
  side: Side,
): string | undefined => {
  if (decl.prop === `${box}-${side}`) return decl.value
  if (decl.prop === box) return sideOfShorthand(decl.value, side)
  const block = side === 'top' || side === 'bottom'
  if (block && decl.prop === `${box}-block`) {
    const [start, end = start] = decl.value.trim().split(/\s+/)
    return side === 'top' ? start : end
  }
  if (block && decl.prop === `${box}-block-${side === 'top' ? 'start' : 'end'}`)
    return decl.value
  return undefined
}

const RELEVANT_TAGS = new Set(['section', 'h2'])
const isBoxProperty = (prop: string): boolean =>
  /^(padding|margin)(-|$)/.test(prop)

// 媒体条件のうち、幅の下限だけを扱う。ほかの条件の中に section・h2 の余白があれば失敗させる。
const minWidthOf = (params: string): number | null => {
  const match = params.match(/^\(min-width:\s*(\d+)px\)$/)
  return match ? Number(match[1]) : null
}

// 型セレクタを空白（子孫結合子）でつないだものだけを読む。クラスを含むもの（.dark body など）は
// ライトモードのクラスのない要素には当たらないので読まない。それ以外の書き方は読めないと返す。
type ParsedSelector =
  { kind: 'tags'; tags: string[] } | { kind: 'class' } | { kind: 'unsupported' }

const parseSelector = (selector: string): ParsedSelector => {
  const compounds = selector.trim().split(/\s+/)
  if (compounds.some((compound) => compound.includes('.')))
    return { kind: 'class' }
  if (compounds.every((compound) => /^[a-z][a-z0-9]*$/.test(compound)))
    return { kind: 'tags', tags: compounds }
  return { kind: 'unsupported' }
}

const touchesRelevantTag = (selector: string): boolean =>
  selector
    .split(/[\s>+~]+/)
    .some((compound) => RELEVANT_TAGS.has(compound.replace(/[:[.].*$/, '')))

const flatten = (root: postcss.Root): FlatDeclaration[] => {
  const declarations: FlatDeclaration[] = []
  let order = 0
  root.walkDecls((decl) => {
    order += 1
    const rule = decl.parent
    if (!rule || rule.type !== 'rule') return
    let minWidth = 0
    let unsupportedMedia: string | null = null
    for (
      let node = rule.parent;
      node && node.type !== 'root';
      node = node.parent
    ) {
      if (node.type === 'atrule' && (node as postcss.AtRule).name === 'media') {
        const params = (node as postcss.AtRule).params
        const width = minWidthOf(params)
        if (width === null) unsupportedMedia = params
        else minWidth = Math.max(minWidth, width)
      }
    }
    for (const selector of (rule as postcss.Rule).selectors) {
      const relevant = isBoxProperty(decl.prop) && touchesRelevantTag(selector)
      if (unsupportedMedia !== null) {
        assert.ok(
          !relevant,
          `読めない媒体条件 @media ${unsupportedMedia} の中に「${selector} { ${decl.prop} }」がある`,
        )
        continue
      }
      const parsed = parseSelector(selector)
      if (parsed.kind === 'unsupported') {
        assert.ok(
          !relevant,
          `読めないセレクタ「${selector}」が ${decl.prop} を指定している`,
        )
        continue
      }
      if (parsed.kind === 'class') continue
      declarations.push({
        tags: parsed.tags,
        minWidth,
        prop: decl.prop,
        value: decl.value,
        important: decl.important === true,
        order,
      })
    }
  })
  return declarations
}

// 子孫結合子だけのセレクタが、祖先から要素までのタグの並びに当たるか。
const matches = (selectorTags: string[], elementPath: string[]): boolean => {
  if (selectorTags.at(-1) !== elementPath.at(-1)) return false
  let cursor = elementPath.length - 2
  for (let i = selectorTags.length - 2; i >= 0; i -= 1) {
    while (cursor >= 0 && elementPath[cursor] !== selectorTags[i]) cursor -= 1
    if (cursor < 0) return false
    cursor -= 1
  }
  return true
}

let declarations: FlatDeclaration[]

before(async () => {
  const source = readFileSync(GLOBALS_PATH, 'utf8')
  // 本番と同じく tailwind で @apply を展開し、出力に残る CSS の入れ子をほどいてから読む。
  const compiled = await postcss([
    tailwindcss({ ...config, content: [{ raw: '', extension: 'html' }] }),
  ]).process(source, { from: GLOBALS_PATH.pathname })
  const flat = await postcss([tailwindNesting()]).process(compiled.css, {
    from: undefined,
  })
  declarations = flatten(flat.root)
})

// 祖先の並びと幅から、指定した辺の余白に勝つ宣言の値を px で返す。
const resolvedPx = (
  elementPath: string[],
  width: number,
  box: BoxProperty,
  side: Side,
): number => {
  const candidates = declarations
    .filter((decl) => decl.minWidth <= width && matches(decl.tags, elementPath))
    .map((decl) => ({ decl, value: valueFor(decl, box, side) }))
    .filter(
      (entry): entry is { decl: FlatDeclaration; value: string } =>
        entry.value !== undefined,
    )
    .sort(
      (a, b) =>
        Number(a.decl.important) - Number(b.decl.important) ||
        a.decl.tags.length - b.decl.tags.length ||
        a.decl.order - b.decl.order,
    )
  const winner = candidates.at(-1)
  assert.ok(
    winner,
    `${elementPath.join(' > ')} の ${box}-${side} を決める宣言がある`,
  )
  const match = winner.value.match(/^(-?[\d.]+)(px|rem)?$/)
  assert.ok(match, `${box}-${side} の値「${winner.value}」を px にできる`)
  const amount = Number(match[1])
  return match[2] === 'rem' ? amount * 16 : amount
}

const MOBILE = 390
const DESKTOP = 1280

const OUTER_SECTION = ['html', 'body', 'main', 'section']
// /blog の ArticleList の section > ChannelLinks の section、記事の page の section >
// ArticleContent の中の ArticleShare・RelatedArticles の section と同じく、間に別の要素を挟む。
const NESTED_SECTION = [...OUTER_SECTION, 'div', 'section']

for (const [label, width, expected] of [
  ['スマホ（390px）', MOBILE, 48],
  ['PC（1280px）', DESKTOP, 64],
] as const) {
  test(`section: ${label}では、いちばん外の section の上下の余白は ${expected}px`, () => {
    // Given/When: main の直下の section の余白を求める
    // Then: 上下とも決めた値（py-12 / md:py-16）が 1 回効く
    assert.equal(resolvedPx(OUTER_SECTION, width, 'padding', 'top'), expected)
    assert.equal(
      resolvedPx(OUTER_SECTION, width, 'padding', 'bottom'),
      expected,
    )
  })

  test(`section: ${label}では、入れ子の section に上下の余白を足さない`, () => {
    // Given/When: section の中の section の余白を求める
    // Then: 外の section の余白だけが効き、入れ子の section の上下は 0
    assert.equal(resolvedPx(NESTED_SECTION, width, 'padding', 'top'), 0)
    assert.equal(resolvedPx(NESTED_SECTION, width, 'padding', 'bottom'), 0)
  })

  test(`section: ${label}では、2 段より深い入れ子の section にも上下の余白を足さない`, () => {
    // Given/When: section の中の section の中の section の余白を求める
    const deeper = [...NESTED_SECTION, 'section']
    // Then: 深さによらず、上下は 0
    assert.equal(resolvedPx(deeper, width, 'padding', 'top'), 0)
    assert.equal(resolvedPx(deeper, width, 'padding', 'bottom'), 0)
  })

  test(`section: ${label}でも、入れ子の section の左右の余白（px-4）は変えない`, () => {
    // Given/When: 入れ子の section の左右の余白を求める
    // Then: 縦の余白だけをやめ、左右は外の section と同じ 16px のまま
    assert.equal(resolvedPx(NESTED_SECTION, width, 'padding', 'left'), 16)
    assert.equal(resolvedPx(NESTED_SECTION, width, 'padding', 'right'), 16)
  })

  test(`h2: ${label}では、section の中の h2 の上に余白を付けない`, () => {
    // Given/When: section の中の h2 の上の余白を求める
    // Then: my-8 の上の 32px が section の余白に足されない
    assert.equal(
      resolvedPx([...OUTER_SECTION, 'h2'], width, 'margin', 'top'),
      0,
    )
  })

  test(`h2: ${label}では、入れ子の section の中の h2 の上にも余白を付けない`, () => {
    // Given/When: 入れ子の section の中の h2 の上の余白を求める
    // Then: 0
    assert.equal(
      resolvedPx([...NESTED_SECTION, 'h2'], width, 'margin', 'top'),
      0,
    )
  })
}
