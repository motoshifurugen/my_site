// 意味を持たない罫線を消し、境を面（背景色）で示す（Issue #583 見た目の整理 2 / TDD 先行）
// 契約を固定する回帰防止テスト。
//
// モック README「1. 罫線」と「決めた数値」の「罫線」「面の分け方」が正本。
// - 消す: ページ見出しの下の線（AnimatedLine）・フッターの区切り線・GitHub ボタンの枠・送信ボタンの枠
// - 面に置き換える: 入力欄・カテゴリ・共有ボタン・関連記事・Zenn と note の案内・「プロフィール →」
//   面の色は「地 #F6F6F6 の上は白、白の上は #F6F6F6」。ダークでも面が周りと分かれて見えること。
// - 入力欄のフォーカスは輪郭（outline）で出す
// - 残す: 経歴の線（幅を 4px から 2px にする）
//
// class 名の文字列ではなく、SSR で描画した要素の class を本番と同じ tailwind 設定で CSS にし、
// 生成された宣言（border の幅と色・背景色・outline・高さ）を variant ごとに見る。
// border-transparent で線を見えなくしただけの実装や、hover のときだけ枠を残す実装も、
// border の宣言が残るので見分けられる。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は border の宣言や AnimatedLine が残っているため RED、実装後に GREEN。

import type { PostMeta, TagCount } from '@/types/posts'
import assert from 'node:assert/strict'
import { register } from 'node:module'
import { before, describe, test } from 'node:test'
import postcss from 'postcss'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import tailwindcss from 'tailwindcss'
import config from '../../tailwind.config'

const linkMock =
  'data:text/javascript,' +
  encodeURIComponent(
    "export default function Link(props){return React.createElement('a',{href:props.href,className:props.className,style:props.style,target:props.target,rel:props.rel},props.children)}",
  )

const navMock =
  'data:text/javascript,' +
  encodeURIComponent(
    "export function usePathname(){return '/blog'}\nexport function useRouter(){return {push(){},replace(){},prefetch(){},back(){},forward(){},refresh(){}}}\nexport function useSearchParams(){return {get(){return null}}}",
  )

// node:test + tsx の interop 差異で next/image が実コンポーネントに解決されないため、
// WorkList.test.tsx と同じテスト専用シムへ張り替える。
const imageShimUrl = new URL(
  './components/__testShims__/nextImage.mjs',
  import.meta.url,
).href

const resolveHook = `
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
  return nextResolve(specifier, context)
}
`
register(
  'data:text/javascript,' + encodeURIComponent(resolveHook),
  import.meta.url,
)
// next/link の data: モックが React.createElement を呼ぶため React をグローバルに渡す。
;(globalThis as Record<string, unknown>).React = React

// ── 描画した HTML から要素と、その要素に効く CSS 宣言を取り出す ──

interface RenderedElement {
  tag: string
  attributes: string
  classes: string[]
}

interface StyleDeclaration {
  className: string
  variants: string[]
  prop: string
  value: string
}

// React は属性値の < > " を実体参照にするので、開始タグは > までで切り出せる。
const elementsOf = (html: string): RenderedElement[] =>
  [...html.matchAll(/<([a-zA-Z][\w-]*)(\s[^>]*)?>/g)].map((match) => {
    const attributes = match[2] ?? ''
    const classAttr = /\sclass="([^"]*)"/.exec(attributes)
    return {
      tag: match[1],
      attributes,
      classes: classAttr ? classAttr[1].split(/\s+/).filter(Boolean) : [],
    }
  })

// tailwind の selector（`.dark\:hover\:bg-x:hover:is(.dark *)` など）から先頭のクラス名を取り出す。
const classNameOfSelector = (selector: string): string => {
  const start = selector.indexOf('.')
  let name = ''
  for (let i = start + 1; i < selector.length; i++) {
    const char = selector[i]
    if (char === '\\') {
      name += selector[i + 1]
      i++
    } else if (/[\w-]/.test(char)) {
      name += char
    } else {
      break
    }
  }
  return name
}

const variantsOf = (className: string): string[] =>
  className.split(':').slice(0, -1)

// 本番と同じ tailwind 設定で、渡したクラスから生成される宣言を集める。
const declarationsOf = async (
  classes: string[],
): Promise<StyleDeclaration[]> => {
  const unique = [...new Set(classes)]
  const result = await postcss([
    tailwindcss({
      ...config,
      content: [
        { raw: `<div class="${unique.join(' ')}"></div>`, extension: 'html' },
      ],
    }),
  ]).process('@tailwind utilities;', { from: undefined })
  const declarations: StyleDeclaration[] = []
  result.root.walkDecls((decl) => {
    const rule = decl.parent
    assert.ok(rule && rule.type === 'rule', '宣言は rule の中にある')
    for (const selector of (rule as postcss.Rule).selectors) {
      const className = classNameOfSelector(selector)
      if (!unique.includes(className)) continue
      declarations.push({
        className,
        variants: variantsOf(className),
        prop: decl.prop,
        value: decl.value,
      })
    }
  })
  return declarations
}

const declarationsOfElements = (
  elements: RenderedElement[],
): Promise<StyleDeclaration[]> =>
  declarationsOf(elements.flatMap((element) => element.classes))

// 線を描く宣言: border の幅・色・形と、border の代わりになる ring。角丸は線ではない。
const isLineDeclaration = ({ prop }: StyleDeclaration): boolean =>
  (/^(--tw-)?border/.test(prop) && !/radius|spacing|collapse/.test(prop)) ||
  /^--tw-ring-(shadow|color|offset-shadow)$/.test(prop)

const lineDeclarationsOf = (
  declarations: StyleDeclaration[],
): StyleDeclaration[] => declarations.filter(isLineDeclaration)

const describeDeclarations = (declarations: StyleDeclaration[]): string[] =>
  declarations.map(
    ({ variants, prop, value }) =>
      `${[...variants, ''].join(':')}${prop}: ${value}`,
  )

const sameVariants = (a: string[], b: string[]): boolean =>
  a.length === b.length && a.every((variant, i) => variant === b[i])

// ライトは variant なし、ダークは dark: の背景色。ダークに指定がなければライトの色がそのまま効く。
const backgroundOf = (
  declarations: StyleDeclaration[],
  mode: 'light' | 'dark',
): string | undefined => {
  const pick = (variants: string[]): string | undefined =>
    declarations.find(
      (decl) =>
        decl.prop === 'background-color' &&
        sameVariants(decl.variants, variants),
    )?.value
  return mode === 'dark' ? (pick(['dark']) ?? pick([])) : pick([])
}

// tailwind は rgb(r g b / …) で色を出すので、#RRGGBB を r g b に直して比べる。
const rgbOf = (hex: string): string => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgb(${r} ${g} ${b}`
}

const isColor = (value: string | undefined, hex: string): boolean =>
  value !== undefined && value.startsWith(rgbOf(hex))

// tailwind.config.ts の色。README「面の分け方」の地 #F6F6F6（main-white）と白（white）、
// ダークの地（night-black）と白い面に当たる面（night-gray）。
const MAIN_WHITE = '#F6F6F6'
const WHITE = '#FFFFFF'
const NIGHT_BLACK = '#2E2E3F'
const NIGHT_GRAY = '#4B4B5A'

const toPx = (value: string): number | undefined => {
  const match = value.match(/^(-?[\d.]+)(px|rem)$/)
  if (!match) return undefined
  const amount = Number(match[1])
  return match[2] === 'rem' ? amount * 16 : amount
}

// AnimatedLine と同じ形の線: 高さ 2px 以下で背景色を持つ要素。
const thinBarsOf = async (html: string): Promise<string[]> => {
  const elements = elementsOf(html)
  const all = await declarationsOfElements(elements)
  const bars: string[] = []
  for (const element of elements) {
    const declarations = all.filter((decl) =>
      element.classes.includes(decl.className),
    )
    const height = declarations.find(
      (decl) => decl.prop === 'height' && decl.variants.length === 0,
    )
    const heightPx = height ? toPx(height.value) : undefined
    const painted = declarations.some(
      (decl) => decl.prop === 'background-color',
    )
    if (heightPx !== undefined && heightPx <= 2 && painted)
      bars.push(`<${element.tag} class="${element.classes.join(' ')}">`)
  }
  return bars
}

const isFocusVariant = (variant: string): boolean =>
  variant === 'focus' || variant === 'focus-visible'

// ── 描画する部品 ──

type I18nProviderComponent = React.FC<{ children: React.ReactNode }>
let I18nProvider: I18nProviderComponent

const withI18n = (node: React.ReactNode): string =>
  renderToStaticMarkup(<I18nProvider>{node}</I18nProvider>)

before(async () => {
  I18nProvider = (await import('../i18n/context'))
    .I18nProvider as unknown as I18nProviderComponent
})

const importDefault = async <P,>(path: string): Promise<React.FC<P>> =>
  (await import(path)).default as unknown as React.FC<P>

const POST: PostMeta = {
  slug: 'test_post',
  title: '関連する記事',
  date: '2026-12-24',
  tags: ['ブログ'],
}

// ── 消す: ページ見出しの下の線（AnimatedLine） ──

describe('ページ見出しの下の線を消す', () => {
  const PAGES: Array<{ name: string; render: () => Promise<string> }> = [
    {
      name: 'お問い合わせ（/contact）',
      render: async () =>
        withI18n(
          React.createElement(await importDefault('./(pages)/contact/page')),
        ),
    },
    {
      name: '経歴（/skills）',
      render: async () =>
        withI18n(
          React.createElement(await importDefault('./(pages)/skills/page')),
        ),
    },
    {
      name: 'プロフィール（/profile）',
      render: async () =>
        withI18n(
          React.createElement(await importDefault('./(pages)/profile/page')),
        ),
    },
    {
      name: '404 とメンテナンス画面（MaintenanceTemplate）',
      render: async () =>
        withI18n(React.createElement(await importDefault('./not-found'))),
    },
    {
      name: 'ブログ一覧（/blog）',
      render: async () => {
        const ArticleList = await importDefault<{ initialPosts: PostMeta[] }>(
          './components/templates/ArticleList',
        )
        return withI18n(<ArticleList initialPosts={[POST]} />)
      },
    },
    {
      name: '短歌（読み込み中の表示）',
      render: async () =>
        withI18n(
          React.createElement(await importDefault('./(pages)/_tanka/page')),
        ),
    },
  ]

  for (const { name, render } of PAGES) {
    test(`${name}: 見出しの下に線を描かない`, async () => {
      // Given/When: ページを描画する
      const html = await render()
      // Then: 高さ 2px 以下で塗った線の要素がない
      assert.deepEqual(await thinBarsOf(html), [], '線の要素を描かない')
    })
  }
})

// ── 消す: フッターの区切り線と、ダークだけの見出しの線 ──

describe('フッターの線を消す', () => {
  const renderFooter = async (): Promise<string> =>
    withI18n(
      React.createElement(await importDefault('./components/templates/Footer')),
    )

  test('Footer: 2 つのブロックの間に区切り線（border）を描かない', async () => {
    // Given/When: フッターを描画する
    const elements = elementsOf(await renderFooter())
    // Then: スマホの横線・PC の縦線のどちらの border も生成されない
    assert.deepEqual(
      describeDeclarations(
        lineDeclarationsOf(await declarationsOfElements(elements)),
      ),
      [],
      'フッターに border の宣言がない',
    )
  })

  test('Footer: ダークだけで出していた見出しの線を描かない', async () => {
    // Given/When: フッターを描画する（hidden dark:block の中身も SSR には出る）
    const html = await renderFooter()
    // Then: 高さ 2px 以下で塗った線の要素がない
    assert.deepEqual(await thinBarsOf(html), [], '線の要素を描かない')
  })
})

// ── 消す: メニューの GitHub ボタンの枠 ──

describe('メニューの GitHub ボタンの枠を消す', () => {
  const renderGithub = async (): Promise<string> => {
    const GithubLinkButton = await importDefault<{ index: number }>(
      './components/molecules/GithubLinkButton',
    )
    return renderToStaticMarkup(<GithubLinkButton index={5} />)
  }

  test('GithubLinkButton: 枠（border）を描かない', async () => {
    // Given/When: メニューの GitHub ボタンを描画する
    const elements = elementsOf(await renderGithub())
    // Then: ライト・ダーク・hover のどれでも border が生成されない
    assert.deepEqual(
      describeDeclarations(
        lineDeclarationsOf(await declarationsOfElements(elements)),
      ),
      [],
      'GitHub ボタンに border の宣言がない',
    )
  })

  test('GithubLinkButton: メニューからは外さず、リポジトリへのリンクを残す', async () => {
    // Given/When: メニューの GitHub ボタンを描画する
    const links = elementsOf(await renderGithub()).filter(
      (element) => element.tag === 'a',
    )
    // Then: リポジトリへのリンクが 1 つある
    assert.equal(links.length, 1, 'リンクが 1 つある')
    assert.match(
      links[0].attributes,
      /href="https:\/\/github\.com\/motoshifurugen\/my_site"/,
    )
  })
})

// ── 面に置き換える: 入力欄 3 つ（フォーカスは輪郭） ──

interface InputCase {
  name: string
  tag: 'input' | 'textarea'
  render: () => Promise<string>
  surface: { hex: string; label: string }
  darkAround: { hex: string; label: string }
}

const INPUTS: InputCase[] = [
  {
    name: '記事の検索欄（PostSearchBox）',
    tag: 'input',
    render: async () => {
      const PostSearchBox = await importDefault<{
        value: string
        onChange: (value: string) => void
      }>('./components/molecules/PostSearchBox')
      return withI18n(<PostSearchBox value="" onChange={() => {}} />)
    },
    // 地（#F6F6F6）の上に置くので白い面
    surface: { hex: WHITE, label: '白' },
    darkAround: { hex: NIGHT_BLACK, label: 'ダークの地 night-black' },
  },
  {
    name: 'お問い合わせの 1 行の入力欄（InputText）',
    tag: 'input',
    render: async () => {
      const InputText = await importDefault<{
        label: string
        name: string
        id: string
      }>('./components/molecules/InputText')
      return withI18n(<InputText label="お名前" name="name" id="name" />)
    },
    // 白いフォーム（Form.tsx の bg-white）の上に置くので #F6F6F6 の面
    surface: { hex: MAIN_WHITE, label: '#F6F6F6' },
    darkAround: { hex: NIGHT_GRAY, label: 'ダークのフォーム night-gray' },
  },
  {
    name: 'お問い合わせの複数行の入力欄（InputLongText）',
    tag: 'textarea',
    render: async () => {
      const InputLongText = await importDefault<{
        label: string
        name: string
        id: string
      }>('./components/molecules/InputLongText')
      return withI18n(
        <InputLongText label="内容" name="message" id="message" />,
      )
    },
    surface: { hex: MAIN_WHITE, label: '#F6F6F6' },
    darkAround: { hex: NIGHT_GRAY, label: 'ダークのフォーム night-gray' },
  },
]

const fieldOf = async ({
  tag,
  render,
}: InputCase): Promise<RenderedElement> => {
  const fields = elementsOf(await render()).filter(
    (element) => element.tag === tag,
  )
  assert.equal(fields.length, 1, `<${tag}> が 1 つある`)
  return fields[0]
}

describe('入力欄の枠を面に置き換え、フォーカスを輪郭で出す', () => {
  for (const input of INPUTS) {
    test(`${input.name}: 枠（border）を描かない`, async () => {
      // Given/When: 入力欄を描画する
      const declarations = await declarationsOf((await fieldOf(input)).classes)
      // Then: ライト・ダーク・フォーカスのどれでも border が生成されない
      assert.deepEqual(
        describeDeclarations(lineDeclarationsOf(declarations)),
        [],
        '入力欄に border の宣言がない',
      )
    })

    test(`${input.name}: ライトは${input.surface.label}の面にする`, async () => {
      // Given/When: 入力欄を描画する
      const declarations = await declarationsOf((await fieldOf(input)).classes)
      // Then: 置き場所の色と違う面の色で境を示す
      const background = backgroundOf(declarations, 'light')
      assert.ok(
        isColor(background, input.surface.hex),
        `背景色が ${input.surface.hex}（実際: ${background}）`,
      )
    })

    test(`${input.name}: ダークでも面が${input.darkAround.label}と分かれる`, async () => {
      // Given/When: 入力欄を描画する
      const declarations = await declarationsOf((await fieldOf(input)).classes)
      // Then: ダークで効く背景色があり、置き場所の色と違う
      const background = backgroundOf(declarations, 'dark')
      assert.ok(background !== undefined, 'ダークで効く背景色がある')
      assert.ok(
        !isColor(background, input.darkAround.hex),
        `ダークの背景色が ${input.darkAround.hex} ではない（実際: ${background}）`,
      )
    })

    test(`${input.name}: フォーカスを輪郭（outline）で出す`, async () => {
      // Given/When: 入力欄を描画する
      const declarations = await declarationsOf((await fieldOf(input)).classes)
      const focus = declarations.filter((decl) =>
        decl.variants.some(isFocusVariant),
      )
      // Then: フォーカスのとき実線・幅あり・色ありの outline が出る
      assert.ok(
        focus.some(
          (decl) => decl.prop === 'outline-style' && decl.value === 'solid',
        ),
        'フォーカスで outline-style: solid',
      )
      const width = focus.find((decl) => decl.prop === 'outline-width')
      assert.ok(
        width && (toPx(width.value) ?? 0) > 0,
        `フォーカスで outline の幅が 0 より大きい（実際: ${width?.value}）`,
      )
      assert.ok(
        focus.some((decl) => decl.prop === 'outline-color'),
        'フォーカスで outline の色を指定する',
      )
    })

    test(`${input.name}: 輪郭を消す outline-none を残さない`, async () => {
      // Given/When: 入力欄を描画する
      const declarations = await declarationsOf((await fieldOf(input)).classes)
      // Then: 透明な outline の一括指定（outline-none）がどの状態にもない
      assert.deepEqual(
        describeDeclarations(
          declarations.filter(
            (decl) => decl.prop === 'outline' && /transparent/.test(decl.value),
          ),
        ),
        [],
        'outline-none の宣言がない',
      )
    })
  }
})

// ── 面に置き換える: カテゴリ・共有・関連記事・Zenn と note の案内・「プロフィール →」 ──

interface SurfaceCase {
  name: string
  // 線を消して面にする要素（同じ見た目の要素が並ぶときはすべて）
  targets: () => Promise<RenderedElement[]>
  light: string
  // ダークの面の色。README・計画で決まっていないものは置き場所の色だけを除く。
  dark: { equals: string } | { differsFrom: string }
  hover: boolean
}

const SURFACES: SurfaceCase[] = [
  {
    name: 'カテゴリ（TagCountList）',
    targets: async () => {
      const TagCountList = await importDefault<{ tagCounts: TagCount[] }>(
        './components/molecules/TagCountList',
      )
      const html = withI18n(
        <TagCountList
          tagCounts={[
            { tag: 'ブログ', count: 3 },
            { tag: 'Next.js', count: 1 },
          ]}
        />,
      )
      return elementsOf(html).filter((element) => element.tag === 'a')
    },
    light: WHITE,
    dark: { equals: NIGHT_GRAY },
    hover: true,
  },
  {
    name: '共有ボタン（ArticleShare の X・はてな・リンクのコピー）',
    targets: async () => {
      const ArticleShare = await importDefault<{ title: string; url: string }>(
        './components/organisms/ArticleShare',
      )
      const html = withI18n(
        <ArticleShare
          title="記事"
          url="https://furugen-island.com/my_site/blog/test_post"
        />,
      )
      return elementsOf(html).filter(
        (element) => element.tag === 'a' || element.tag === 'button',
      )
    },
    light: MAIN_WHITE,
    dark: { equals: NIGHT_BLACK },
    hover: true,
  },
  {
    name: '関連記事（RelatedArticles）',
    targets: async () => {
      const RelatedArticles = await importDefault<{ posts: PostMeta[] }>(
        './components/organisms/RelatedArticles',
      )
      const html = withI18n(
        <RelatedArticles
          posts={[POST, { ...POST, slug: 'other_post', title: '別の記事' }]}
        />,
      )
      return elementsOf(html).filter((element) => element.tag === 'a')
    },
    light: MAIN_WHITE,
    dark: { equals: NIGHT_BLACK },
    hover: true,
  },
  {
    name: 'Zenn と note の案内（ChannelCard）',
    targets: async () => {
      const ChannelCard = await importDefault<{
        href: string
        icon: React.ReactNode
        label: string
      }>('./components/molecules/ChannelCard')
      const html = renderToStaticMarkup(
        <ChannelCard href="https://zenn.dev/" icon="Z" label="Zenn" />,
      )
      return elementsOf(html).filter((element) => element.tag === 'a')
    },
    light: WHITE,
    dark: { equals: NIGHT_GRAY },
    hover: true,
  },
  {
    name: '「プロフィール →」の丸（TextArrowLinkButton）',
    targets: async () => {
      const TextArrowLinkButton = await importDefault<{
        text: string
        href: string
      }>('./components/molecules/TextArrowLinkButton')
      const html = renderToStaticMarkup(
        <TextArrowLinkButton text="プロフィール" href="/profile" />,
      )
      // 矢印を包む丸は、読み上げから外した最初の <span>
      return elementsOf(html)
        .filter(
          (element) =>
            element.tag === 'span' &&
            /aria-hidden="true"/.test(element.attributes),
        )
        .slice(0, 1)
    },
    light: WHITE,
    dark: { differsFrom: NIGHT_BLACK },
    hover: false,
  },
]

const targetsOf = async (surface: SurfaceCase): Promise<RenderedElement[]> => {
  const targets = await surface.targets()
  assert.ok(targets.length > 0, '対象の要素がある')
  return targets
}

describe('枠を面に置き換える', () => {
  for (const surface of SURFACES) {
    test(`${surface.name}: 枠（border）を描かない`, async () => {
      for (const target of await targetsOf(surface)) {
        // Given/When: 対象の要素の class から CSS を作る
        const declarations = await declarationsOf(target.classes)
        // Then: ライト・ダーク・hover のどれでも border が生成されない
        assert.deepEqual(
          describeDeclarations(lineDeclarationsOf(declarations)),
          [],
          `<${target.tag}> に border の宣言がない`,
        )
      }
    })

    test(`${surface.name}: ライトの面の色は ${surface.light}`, async () => {
      for (const target of await targetsOf(surface)) {
        // Given/When: 対象の要素の class から CSS を作る
        const background = backgroundOf(
          await declarationsOf(target.classes),
          'light',
        )
        // Then: README「面の分け方」の色で境を示す
        assert.ok(
          isColor(background, surface.light),
          `<${target.tag}> の背景色が ${surface.light}（実際: ${background}）`,
        )
      }
    })

    const { dark } = surface
    const darkTitle =
      'equals' in dark
        ? `ダークの面の色は ${dark.equals}`
        : `ダークでも面が地の ${dark.differsFrom} と分かれる`
    test(`${surface.name}: ${darkTitle}`, async () => {
      for (const target of await targetsOf(surface)) {
        // Given/When: 対象の要素の class から CSS を作る
        const background = backgroundOf(
          await declarationsOf(target.classes),
          'dark',
        )
        // Then: ダークでも面の色で境が見える
        assert.ok(background !== undefined, 'ダークで効く背景色がある')
        if ('equals' in dark)
          assert.ok(
            isColor(background, dark.equals),
            `<${target.tag}> のダークの背景色が ${dark.equals}（実際: ${background}）`,
          )
        else
          assert.ok(
            !isColor(background, dark.differsFrom),
            `<${target.tag}> のダークの背景色が ${dark.differsFrom} ではない（実際: ${background}）`,
          )
      }
    })

    if (surface.hover)
      test(`${surface.name}: hover の反応を線ではなく見た目の変化で出す`, async () => {
        for (const target of await targetsOf(surface)) {
          // Given/When: 対象の要素の class から CSS を作る
          const hover = (await declarationsOf(target.classes)).filter((decl) =>
            decl.variants.includes('hover'),
          )
          // Then: hover の宣言があり、そのどれも線ではない
          assert.ok(
            hover.some((decl) => !isLineDeclaration(decl)),
            `<${target.tag}> に線でない hover の宣言がある`,
          )
        }
      })
  }

  test('「プロフィール →」の丸: 丸い形（rounded-full）のまま残す', async () => {
    // Given/When: 矢印を包む丸の class から CSS を作る
    const [circle] = await targetsOf(SURFACES[SURFACES.length - 1])
    const declarations = await declarationsOf(circle.classes)
    // Then: 丸そのものは消さず、border-radius: 9999px の丸として残す
    assert.ok(
      declarations.some(
        (decl) =>
          decl.prop === 'border-radius' &&
          decl.value === '9999px' &&
          decl.variants.length === 0,
      ),
      '丸の border-radius が 9999px',
    )
  })
})

// ── 残す: 経歴の線（幅を 4px から 2px にする） ──

describe('経歴の線を残し、幅を 2px にする', () => {
  const timelineDeclarations = async (): Promise<StyleDeclaration[]> => {
    const SkillTimeline = await importDefault<Record<string, never>>(
      './components/organisms/SkillTimeline',
    )
    const [root] = elementsOf(withI18n(<SkillTimeline />))
    assert.ok(root, 'SkillTimeline の外側の要素がある')
    return declarationsOf(root.classes)
  }

  test('SkillTimeline: 左に 2px の線を描く', async () => {
    // Given/When: 経歴のグラフを描画する
    const declarations = await timelineDeclarations()
    // Then: 左の border の幅が 2px で、線の色がある
    const leftWidths = declarations.filter(
      (decl) =>
        decl.variants.length === 0 &&
        (decl.prop === 'border-left-width' ||
          decl.prop === 'border-inline-start-width'),
    )
    assert.deepEqual(
      leftWidths.map((decl) => decl.value),
      ['2px'],
      '左の線の幅が 2px',
    )
    assert.ok(
      declarations.some(
        (decl) => decl.variants.length === 0 && decl.prop === 'border-color',
      ),
      '線の色がある',
    )
  })

  test('SkillTimeline: 左以外に線を描かない', async () => {
    // Given/When: 経歴のグラフを描画する
    const declarations = await timelineDeclarations()
    // Then: 上・右・下や全周の border の幅を持たない
    const otherWidths = declarations.filter(
      (decl) =>
        /^border(-(top|right|bottom|inline-end))?-width$/.test(decl.prop) &&
        toPx(decl.value) !== 0,
    )
    assert.deepEqual(describeDeclarations(otherWidths), [], '左以外の線がない')
  })
})
