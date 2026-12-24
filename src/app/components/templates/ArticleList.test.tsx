// ブログ一覧（ArticleList）の見出し・絞り込みの解除・Zenn と note の位置・段の余白
// （Issue #584 見た目の整理 3 / TDD 先行）の描画契約を固定する単体テスト。
//
// モック design/mocks/ui-cleanup-2026-12-16/ の README「4. 重複」「決めた数値」が正本。
//   - 見出しは「ブログ」（t.blog.title）の h1 が 1 つだけ。「すべて」は出さない
//   - タグで絞ったときだけ、「ブログ」の横にタグ名と解除（t.blog.clearTag）を出す。
//     タグ名は見出しにしない。空の ?tag= は絞り込みなしとして扱う
//   - 解除を押すと /blog へ戻る
//   - Zenn と note の案内（ChannelLinks）は一覧の下に、絞り込みや 0 件に関係なく 1 回だけ出す
//   - 見出し → 検索 24px、検索 → カテゴリ 24px、カテゴリ → カード 32px
//   - 一覧と案内の間は画面の高さや件数で変わらず、section の縦の余白（48px・PC 64px）は 1 回だけ
//
// ArticleList を renderToStaticMarkup で描画し、HTML を木にして要素の親子と並び順を見る。
// next/navigation は globalThis の tag と router を返すモックへ張り替える。
// renderToStaticMarkup は onClick を HTML に出さないため、src 配下のモジュールの
// react/jsx-runtime を、button の props を記録してから本物へ渡すモックへ張り替える。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は「すべて」の h2 と上にある ChannelLinks が残り、t.blog.clearTag も無いため RED、実装後に GREEN。

import type { Locale } from '@/i18n/types'
import type { PostMeta } from '@/types/posts'
import assert from 'node:assert/strict'
import { register } from 'node:module'
import { before, beforeEach, describe, test } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as jsxDevRuntime from 'react/jsx-dev-runtime'
import * as jsxRuntime from 'react/jsx-runtime'
import { translations } from '../../../i18n/translations'

interface TestGlobals {
  __articleListTag: string | null
  __articleListPushes: string[]
  __articleListButtons: Array<Record<string, unknown>>
  __realJsxRuntime: typeof jsxRuntime
  __realJsxDevRuntime: typeof jsxDevRuntime
  React: typeof React
}
const globals = globalThis as unknown as TestGlobals
globals.__realJsxRuntime = jsxRuntime
globals.__realJsxDevRuntime = jsxDevRuntime
globals.__articleListTag = null
globals.__articleListPushes = []
globals.__articleListButtons = []
// next/link の data: モックが React.createElement を呼ぶため React をグローバルに渡す。
globals.React = React

const linkMock =
  'data:text/javascript,' +
  encodeURIComponent(
    "export default function Link(props){return React.createElement('a',{href:props.href,className:props.className,target:props.target,rel:props.rel},props.children)}",
  )

const navMock =
  'data:text/javascript,' +
  encodeURIComponent(
    [
      "export function usePathname(){return '/blog'}",
      'export function useRouter(){return {push(href){globalThis.__articleListPushes.push(href)},replace(){},prefetch(){},back(){},forward(){},refresh(){}}}',
      "export function useSearchParams(){return {get(key){return key === 'tag' ? globalThis.__articleListTag : null}}}",
    ].join('\n'),
  )

const recordButton =
  "const record = (type, props) => { if (type === 'button') globalThis.__articleListButtons.push(props) }"

const jsxRuntimeMock =
  'data:text/javascript,' +
  encodeURIComponent(
    [
      recordButton,
      'const rt = globalThis.__realJsxRuntime',
      'export const Fragment = rt.Fragment',
      'export function jsx(type, props, key) { record(type, props); return rt.jsx(type, props, key) }',
      'export function jsxs(type, props, key) { record(type, props); return rt.jsxs(type, props, key) }',
    ].join('\n'),
  )

const jsxDevRuntimeMock =
  'data:text/javascript,' +
  encodeURIComponent(
    [
      recordButton,
      'const rt = globalThis.__realJsxDevRuntime',
      'export const Fragment = rt.Fragment',
      'export function jsxDEV(type, props, key, isStatic, source, self) { record(type, props); return rt.jsxDEV(type, props, key, isStatic, source, self) }',
    ].join('\n'),
  )

// node:test + tsx の interop 差異で next/image が実コンポーネントに解決されないため、
// WorkList.test.tsx と同じテスト専用シムへ張り替える（Sidebar → ProfileCard が使う）。
const imageShimUrl = new URL('../__testShims__/nextImage.mjs', import.meta.url)
  .href

const resolveHook = `
const isProjectSource = (parentURL) =>
  typeof parentURL === 'string' && parentURL.startsWith('file:') &&
  parentURL.includes('/src/') && !parentURL.includes('/node_modules/')
export async function resolve(specifier, context, nextResolve) {
  if (specifier.endsWith('.css')) {
    return { url: 'data:text/javascript,export default {}', shortCircuit: true }
  }
  if (specifier === 'next/link') {
    return { url: ${JSON.stringify(linkMock)}, shortCircuit: true }
  }
  if (specifier === 'next/navigation') {
    return { url: ${JSON.stringify(navMock)}, shortCircuit: true }
  }
  if (specifier === 'next/image' && !(context.parentURL || '').includes('__testShims__')) {
    return { url: ${JSON.stringify(imageShimUrl)}, shortCircuit: true }
  }
  if (specifier === 'react/jsx-runtime' && isProjectSource(context.parentURL)) {
    return { url: ${JSON.stringify(jsxRuntimeMock)}, shortCircuit: true }
  }
  if (specifier === 'react/jsx-dev-runtime' && isProjectSource(context.parentURL)) {
    return { url: ${JSON.stringify(jsxDevRuntimeMock)}, shortCircuit: true }
  }
  return nextResolve(specifier, context)
}
`
register(
  'data:text/javascript,' + encodeURIComponent(resolveHook),
  import.meta.url,
)

type ArticleListComponent = React.FC<{ initialPosts: PostMeta[] }>
type I18nProviderComponent = React.FC<{
  children: React.ReactNode
  initialLocale?: Locale
}>

let ArticleList: ArticleListComponent
let I18nProvider: I18nProviderComponent
before(async () => {
  ArticleList = (await import('./ArticleList'))
    .default as unknown as ArticleListComponent
  I18nProvider = (await import('../../../i18n/context'))
    .I18nProvider as unknown as I18nProviderComponent
})

beforeEach(() => {
  globals.__articleListTag = null
  globals.__articleListPushes = []
  globals.__articleListButtons = []
})

const POSTS: PostMeta[] = [
  {
    slug: 'newer_post',
    title: '新しいほうの記事',
    date: '2026-12-20',
    tags: ['React', 'ブログ'],
  },
  {
    slug: 'older_post',
    title: '古いほうの記事',
    date: '2026-12-01',
    tags: ['ブログ'],
  },
]

// ── 描画した HTML を木にする ──

interface ElementNode {
  tag: string
  classes: string[]
  attributes: string
  parent: ElementNode | null
  children: Array<ElementNode | string>
}

const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
])

const decodeHtml = (text: string): string =>
  text
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')

// React は属性値の < > " を実体参照にするので、タグは > までで切り出せる。
// 隣り合う文字列の間に入る <!-- --> は取り除く。
const parseHtml = (html: string): ElementNode => {
  const root: ElementNode = {
    tag: '#root',
    classes: [],
    attributes: '',
    parent: null,
    children: [],
  }
  let current = root
  const source = html.replace(/<!--[\s\S]*?-->/g, '')
  for (const match of source.matchAll(
    /<(\/?)([a-zA-Z][\w-]*)(\s[^>]*)?>|([^<]+)/g,
  )) {
    const [, closing, tagName, rawAttributes, text] = match
    if (text !== undefined) {
      current.children.push(decodeHtml(text))
      continue
    }
    const tag = tagName.toLowerCase()
    if (closing) {
      assert.equal(current.tag, tag, `</${tag}> の対応する開始タグがある`)
      assert.ok(current.parent, `</${tag}> の親がある`)
      current = current.parent
      continue
    }
    const attributes = rawAttributes ?? ''
    const classAttr = /\sclass="([^"]*)"/.exec(attributes)
    const node: ElementNode = {
      tag,
      classes: classAttr ? classAttr[1].split(/\s+/).filter(Boolean) : [],
      attributes,
      parent: current,
      children: [],
    }
    current.children.push(node)
    if (!VOID_TAGS.has(tag) && !attributes.trimEnd().endsWith('/')) {
      current = node
    }
  }
  assert.equal(current, root, 'すべての要素が閉じている')
  return root
}

const elementChildren = (node: ElementNode): ElementNode[] =>
  node.children.filter(
    (child): child is ElementNode => typeof child !== 'string',
  )

// 文書の順（開始タグの順）に並べた全要素
const allElements = (root: ElementNode): ElementNode[] => {
  const result: ElementNode[] = []
  const walk = (node: ElementNode) => {
    for (const child of elementChildren(node)) {
      result.push(child)
      walk(child)
    }
  }
  walk(root)
  return result
}

const textOf = (node: ElementNode | string): string =>
  (typeof node === 'string' ? node : node.children.map(textOf).join(''))
    .replace(/\s+/g, ' ')
    .trim()

const HEADING_TAGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']

const ancestorsOf = (node: ElementNode): ElementNode[] => {
  const result: ElementNode[] = []
  for (let parent = node.parent; parent; parent = parent.parent) {
    result.push(parent)
  }
  return result
}

const contains = (ancestor: ElementNode, node: ElementNode): boolean =>
  ancestorsOf(node).includes(ancestor)

// 文字がちょうど text の要素のうち、いちばん内側のもの（子に同じ文字の要素を持たないもの）
const innermostWithText = (root: ElementNode, text: string): ElementNode[] =>
  allElements(root).filter(
    (node) =>
      textOf(node) === text &&
      !elementChildren(node).some((child) => textOf(child) === text),
  )

// ── 描画 ──

const render = (tag: string | null, locale: Locale = 'ja'): ElementNode => {
  globals.__articleListTag = tag
  globals.__articleListButtons = []
  const html = renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <ArticleList initialPosts={POSTS} />
    </I18nProvider>,
  )
  return parseHtml(html)
}

const headingsOf = (root: ElementNode): ElementNode[] =>
  allElements(root).filter((node) => HEADING_TAGS.includes(node.tag))

const buttonsOf = (root: ElementNode): ElementNode[] =>
  allElements(root).filter((node) => node.tag === 'button')

const theOnlyH1 = (root: ElementNode): ElementNode => {
  const h1s = allElements(root).filter((node) => node.tag === 'h1')
  assert.equal(h1s.length, 1, `h1 はちょうど 1 つ（実際: ${h1s.length}）`)
  return h1s[0]
}

// 「すべて」をやめる対象の文言（翻訳から消えるので、文字列で持つ）
const ALL_LABELS: Record<Locale, string> = { ja: 'すべて', en: 'All' }

// ── 見出しは「ブログ」の 1 つ ──

describe('見出しは「ブログ」の h1 が 1 つだけ', () => {
  for (const locale of ['ja', 'en'] as const) {
    test(`絞っていないとき、h1 は 1 つで中身は t.blog.title（${locale}）`, () => {
      // Given: ?tag が無い
      // When: 一覧を描画する
      const root = render(null, locale)
      // Then: 見出しの h1 は t.blog.title の 1 つだけ
      assert.equal(textOf(theOnlyH1(root)), translations[locale].blog.title)
    })

    test(`絞っていないとき、「${ALL_LABELS[locale]}」の見出しもボタンも出さない（${locale}）`, () => {
      // Given/When: ?tag が無い一覧を描画する
      const root = render(null, locale)
      // Then: どの見出しの文字にも、どのボタンの文字にも「すべて」が無い
      const label = ALL_LABELS[locale]
      for (const node of [...headingsOf(root), ...buttonsOf(root)]) {
        assert.ok(
          !textOf(node).includes(label),
          `<${node.tag}>「${textOf(node)}」に「${label}」を含まない`,
        )
      }
    })

    test(`タグで絞ったときも、h1 は「ブログ」の 1 つで、タグ名を見出しにしない（${locale}）`, () => {
      // Given: ?tag=React
      // When: 一覧を描画する
      const root = render('React', locale)
      // Then: h1 の中身は t.blog.title だけで、タグ名はどの見出しにも入らない
      assert.equal(textOf(theOnlyH1(root)), translations[locale].blog.title)
      for (const node of headingsOf(root)) {
        assert.ok(
          !textOf(node).includes('React'),
          `<${node.tag}>「${textOf(node)}」にタグ名を含まない`,
        )
      }
    })

    test(`タグで絞ったときも、「${ALL_LABELS[locale]}」の見出しもボタンも出さない（${locale}）`, () => {
      // Given/When: ?tag=React の一覧を描画する
      const root = render('React', locale)
      // Then: 解除のボタンを含め、どの見出し・ボタンの文字にも「すべて」が無い
      const label = ALL_LABELS[locale]
      for (const node of [...headingsOf(root), ...buttonsOf(root)]) {
        assert.ok(
          !textOf(node).includes(label),
          `<${node.tag}>「${textOf(node)}」に「${label}」を含まない`,
        )
      }
    })
  }
})

// ── タグで絞ったときだけ、「ブログ」の横にタグ名と解除 ──

describe('タグで絞ったときだけ、「ブログ」の横にタグ名と解除を出す', () => {
  for (const locale of ['ja', 'en'] as const) {
    test(`?tag=React のとき、h1 と同じ横並びの行にタグ名と解除のボタンがある（${locale}）`, () => {
      // Given: ?tag=React
      const clearLabel = translations[locale].blog.clearTag
      // When: 一覧を描画する
      const root = render('React', locale)
      // Then: h1 の親が横並び（flex で、縦積み flex-col ではない）の行である
      const h1 = theOnlyH1(root)
      const row = h1.parent
      assert.ok(row, 'h1 に親がある')
      assert.ok(
        row.classes.includes('flex'),
        `h1 の親は flex（${row.classes}）`,
      )
      assert.ok(
        !row.classes.some((cls) => /(^|:)flex-col/.test(cls)),
        `h1 の親は縦積みではない（${row.classes}）`,
      )
      // Then: h1 の後ろの兄弟に、タグ名と、文字がちょうど t.blog.clearTag のボタンがある
      const siblings = elementChildren(row).slice(
        elementChildren(row).indexOf(h1) + 1,
      )
      assert.ok(
        siblings.some((node) => textOf(node).includes('React')),
        `h1 の横にタグ名「React」を出す: ${siblings.map(textOf)}`,
      )
      const clearButtons = siblings.flatMap((node) =>
        [node, ...allElements(node)].filter(
          (el) => el.tag === 'button' && textOf(el) === clearLabel,
        ),
      )
      assert.ok(clearLabel.length > 0, 't.blog.clearTag が空でない')
      assert.equal(
        clearButtons.length,
        1,
        `h1 の横に「${clearLabel}」のボタンが 1 つある`,
      )
    })
  }

  for (const [label, tag] of [
    ['?tag が無い', null],
    ['空の ?tag=', ''],
  ] as const) {
    test(`${label}とき、タグ名も解除のボタンも出さない`, () => {
      // Given: 絞り込みなし
      const clearLabel = translations.ja.blog.clearTag
      // When: 一覧を描画する
      const root = render(tag)
      // Then: 解除のボタンがどこにも無い
      assert.deepEqual(
        buttonsOf(root)
          .map(textOf)
          .filter((text) => text === clearLabel),
        [],
        `「${clearLabel}」のボタンを出さない`,
      )
      // Then: h1 の横（後ろの兄弟）に何も出さず、空のタグ名『』も出さない
      const h1 = theOnlyH1(root)
      const row = h1.parent
      assert.ok(row, 'h1 に親がある')
      const siblings = elementChildren(row).slice(
        elementChildren(row).indexOf(h1) + 1,
      )
      assert.deepEqual(
        siblings.map(textOf).filter((text) => text !== ''),
        [],
        'h1 の横に文字を出さない',
      )
      assert.ok(!textOf(root).includes('『』'), '空のタグ名『』を出さない')
    })
  }
})

// ── 解除を押すと /blog へ戻る ──

test('解除のボタンを押すと router.push("/blog") で一覧へ戻る', () => {
  // Given: ?tag=React で描画し、解除のボタンの props を取り出す
  const clearLabel = translations.ja.blog.clearTag
  render('React')
  const textOfChildren = (children: unknown): string => {
    if (typeof children === 'string' || typeof children === 'number')
      return String(children)
    if (Array.isArray(children)) return children.map(textOfChildren).join('')
    if (React.isValidElement(children))
      return textOfChildren((children.props as { children?: unknown }).children)
    return ''
  }
  const clearButtons = globals.__articleListButtons.filter(
    (props) => textOfChildren(props.children).trim() === clearLabel,
  )
  assert.equal(clearButtons.length, 1, `「${clearLabel}」のボタンは 1 つ`)
  const onClick = clearButtons[0].onClick
  assert.equal(typeof onClick, 'function', '解除のボタンは onClick を持つ')
  // When: 押す
  ;(onClick as () => void)()
  // Then: /blog へだけ遷移する
  assert.deepEqual(globals.__articleListPushes, ['/blog'])
})

// ── Zenn と note の案内は一覧の下 ──

describe('Zenn と note の案内（ChannelLinks）は一覧の下に、常に 1 回だけ出す', () => {
  const channelHeading = translations.ja.blog.channels.heading
  const noResults = translations.ja.blog.search.noResults

  const documentIndex = (root: ElementNode, node: ElementNode): number =>
    allElements(root).indexOf(node)

  const theOnlyChannelHeading = (root: ElementNode): ElementNode => {
    const found = innermostWithText(root, channelHeading)
    assert.equal(
      found.length,
      1,
      `「${channelHeading}」はちょうど 1 回（実際: ${found.length}）`,
    )
    return found[0]
  }

  for (const [label, tag, lastItemText] of [
    ['絞っていないとき', null, POSTS[1].title],
    ['タグで絞ったとき', 'React', POSTS[0].title],
    ['該当する記事が 0 件のとき', 'NoSuchTag', noResults],
  ] as const) {
    test(`${label}、案内は一覧の最後（「${lastItemText}」）より後ろにある`, () => {
      // Given/When: 一覧を描画する
      const root = render(tag)
      // Then: 案内の見出しは 1 回だけで、一覧の最後の項目より文書の後ろにある
      const heading = theOnlyChannelHeading(root)
      const lastItems = innermostWithText(root, lastItemText)
      assert.ok(lastItems.length > 0, `「${lastItemText}」を描画する`)
      const lastItem = lastItems[lastItems.length - 1]
      assert.ok(
        documentIndex(root, heading) > documentIndex(root, lastItem),
        `「${channelHeading}」は「${lastItemText}」より後ろ`,
      )
      // Then: 案内は一覧の中（検索欄と同じ列）には入らない
      const searchInput = allElements(root).find(
        (node) =>
          node.tag === 'input' && node.attributes.includes('type="search"'),
      )
      assert.ok(searchInput, '検索欄がある')
      const listColumn = searchInput.parent?.parent
      assert.ok(listColumn, '検索欄を含む列がある')
      assert.ok(!contains(listColumn, heading), '案内は一覧の列の外にある')
    })
  }
})

// ── 段の余白: 見出し → 検索 24px、検索 → カテゴリ 24px、カテゴリ → カード 32px ──

// 余白の class（variant 付きも含む）を、上側・下側に効くものに分ける。
// mx-auto・px-4 のような左右だけのものは含めない。
const TOP_SPACING = /^(?:[\w-]+:)*-?[mp][ty]?-/
const BOTTOM_SPACING = /^(?:[\w-]+:)*-?[mp][by]?-/

const lowestCommonAncestor = (a: ElementNode, b: ElementNode): ElementNode => {
  const ancestorsOfB = ancestorsOf(b)
  const common = ancestorsOf(a).find((node) => ancestorsOfB.includes(node))
  assert.ok(common, '共通の祖先がある')
  return common
}

// node から祖先 stop の手前までの要素（node を含む）
const pathUpTo = (node: ElementNode, stop: ElementNode): ElementNode[] => {
  const path: ElementNode[] = []
  for (let current: ElementNode | null = node; current && current !== stop;) {
    path.push(current)
    current = current.parent
  }
  return path
}

const searchBoxOf = (root: ElementNode): ElementNode => {
  const input = allElements(root).find(
    (node) => node.tag === 'input' && node.attributes.includes('type="search"'),
  )
  assert.ok(input?.parent, '検索欄とその外枠がある')
  return input.parent
}

describe('一覧の段の余白', () => {
  // upper の下端と lower の上端の間に効く余白の class を集める
  const spacingBetween = (upper: ElementNode, lower: ElementNode) => {
    const common = lowestCommonAncestor(upper, lower)
    return {
      upperBottom: pathUpTo(upper, common).flatMap((node) =>
        node.classes.filter((cls) => BOTTOM_SPACING.test(cls)),
      ),
      lowerTop: pathUpTo(lower, common).flatMap((node) =>
        node.classes.filter((cls) => TOP_SPACING.test(cls)),
      ),
    }
  }

  const headingRowOf = (root: ElementNode): ElementNode => {
    const row = theOnlyH1(root).parent
    assert.ok(row, 'h1 に親がある')
    return row
  }

  const categoryNavOf = (root: ElementNode): ElementNode => {
    const navs = allElements(root).filter(
      (node) =>
        node.tag === 'nav' &&
        elementChildren(node).some(
          (child) => textOf(child) === translations.ja.blog.tagList,
        ),
    )
    assert.equal(navs.length, 1, 'カテゴリの nav が 1 つある')
    return navs[0]
  }

  const cardGridOf = (root: ElementNode): ElementNode => {
    const [firstTitle] = innermostWithText(root, POSTS[0].title)
    assert.ok(firstTitle, '最初のカードを描画する')
    const grid = ancestorsOf(firstTitle).find((node) =>
      node.classes.includes('grid'),
    )
    assert.ok(grid, 'カードを並べる grid がある')
    return grid
  }

  test('見出しの行の下は mb-6（24px）だけで、検索の上に余白を足さない', () => {
    // Given/When: 一覧を描画する
    const root = render(null)
    // Then
    assert.deepEqual(spacingBetween(headingRowOf(root), searchBoxOf(root)), {
      upperBottom: ['mb-6'],
      lowerTop: [],
    })
  })

  test('見出しの行の上に、section の余白のほかの余白を足さない（my-5 などを残さない）', () => {
    // Given/When: 一覧を描画する
    const root = render(null)
    const row = headingRowOf(root)
    // Then: 見出しの行から、それを含む section の手前までに上の余白の class が無い
    const section = ancestorsOf(row).find((node) => node.tag === 'section')
    assert.ok(section, '見出しの行は section の中にある')
    assert.deepEqual(
      pathUpTo(row, section).flatMap((node) =>
        node.classes.filter((cls) => TOP_SPACING.test(cls)),
      ),
      [],
    )
  })

  test('検索の下は mb-6（24px）だけで、カテゴリの上に余白を足さない', () => {
    // Given/When: 一覧を描画する
    const root = render(null)
    // Then
    assert.deepEqual(spacingBetween(searchBoxOf(root), categoryNavOf(root)), {
      upperBottom: ['mb-6'],
      lowerTop: [],
    })
  })

  test('カテゴリの下は mb-8（32px）だけで、カードの上に余白を足さない', () => {
    // Given/When: 一覧を描画する
    const root = render(null)
    // Then
    assert.deepEqual(spacingBetween(categoryNavOf(root), cardGridOf(root)), {
      upperBottom: ['mb-8'],
      lowerTop: [],
    })
  })
})

// ── 一覧と案内の間: 画面の高さに左右されず、section の余白は 1 回だけ ──

describe('一覧と Zenn・note の案内の間', () => {
  const STATES = [
    ['絞っていないとき', null],
    ['タグで絞ったとき', 'React'],
    ['該当する記事が 0 件のとき', 'NoSuchTag'],
  ] as const

  // 余白の段（README「決めた数値」: 8/12/16/20/24/32/48/64px = tailwind の 2〜16）と 0
  const SPACING_SCALE = new Set(['0', '2', '3', '4', '5', '6', '8', '12', '16'])
  const VIEWPORT_HEIGHT = /(^|:)(min-h-|h-(screen|dvh|svh|lvh)$)|vh\]$/

  // 一覧の外枠（検索欄の列とサイドバーの列を並べる行）と、案内の見出しの間の経路
  const pathBetweenListAndChannels = (root: ElementNode) => {
    const listRow = searchBoxOf(root).parent?.parent
    assert.ok(listRow, '一覧の外枠がある')
    const headings = innermostWithText(
      root,
      translations.ja.blog.channels.heading,
    )
    assert.equal(headings.length, 1, '案内の見出しが 1 つある')
    const common = lowestCommonAncestor(listRow, headings[0])
    return {
      upper: pathUpTo(listRow, common),
      lower: pathUpTo(headings[0], common),
    }
  }

  // globals.css の section の縦の余白は、いちばん外の section にだけ効く（入れ子は py-0）。
  // 向き合う側を素の pt-0 / pb-0 / py-0 / p-0 で消し、variant で付け直していなければ効かない。
  const isOutermostSection = (node: ElementNode): boolean =>
    node.tag === 'section' &&
    !ancestorsOf(node).some((ancestor) => ancestor.tag === 'section')

  const removesPadding = (node: ElementNode, side: 't' | 'b'): boolean =>
    node.classes.some((cls) => [`p${side}-0`, 'py-0', 'p-0'].includes(cls)) &&
    !node.classes.some((cls) =>
      new RegExp(`^(?:[\\w-]+:)+p[${side}y]?-`).test(cls),
    )

  const effectiveSectionPaddings = (root: ElementNode): string[] => {
    const { upper, lower } = pathBetweenListAndChannels(root)
    return [
      ...upper
        .filter(
          (node) => isOutermostSection(node) && !removesPadding(node, 'b'),
        )
        .map(() => 'section の下の余白'),
      ...lower
        .filter(
          (node) => isOutermostSection(node) && !removesPadding(node, 't'),
        )
        .map(() => 'section の上の余白'),
    ]
  }

  const verticalSpacingClasses = (root: ElementNode): string[] => {
    const { upper, lower } = pathBetweenListAndChannels(root)
    return [
      ...upper.flatMap((node) =>
        node.classes.filter((cls) => BOTTOM_SPACING.test(cls)),
      ),
      ...lower.flatMap((node) =>
        node.classes.filter((cls) => TOP_SPACING.test(cls)),
      ),
    ]
  }

  for (const [label, tag] of STATES) {
    test(`${label}、一覧と案内の間に画面の高さで決まる指定（min-h-screen など）が無い`, () => {
      // Given/When: 一覧を描画する
      const root = render(tag)
      const { upper, lower } = pathBetweenListAndChannels(root)
      // Then: 間の経路のどの要素にも、高さを画面に合わせる class が無い
      assert.deepEqual(
        [...upper, ...lower].flatMap((node) =>
          node.classes.filter((cls) => VIEWPORT_HEIGHT.test(cls)),
        ),
        [],
      )
    })

    test(`${label}、一覧と案内の間に効く section の縦の余白は 1 回だけ`, () => {
      // Given/When: 一覧を描画する
      const root = render(tag)
      // Then: 48px（md 以上 64px）を 2 回足さず、0 回にもしない
      assert.equal(effectiveSectionPaddings(root).length, 1)
    })
  }

  test('一覧と案内の間のほかの縦の余白は段の値だけで、絞り込みや件数で変わらない', () => {
    // Given/When: 3 つの状態で描画する
    const collected = STATES.map(([, tag]) =>
      verticalSpacingClasses(render(tag)),
    )
    // Then: 値は余白の段か 0 で、負の値や任意値を使わない
    for (const cls of collected.flat()) {
      const value = /^(?:[\w-]+:)*[mp][trblxy]?-(.+)$/.exec(cls)?.[1]
      assert.ok(
        value !== undefined && SPACING_SCALE.has(value),
        `${cls} は余白の段の値`,
      )
    }
    // Then: 3 つの状態で同じ指定になる
    assert.deepEqual(collected[1], collected[0])
    assert.deepEqual(collected[2], collected[0])
  })
})
