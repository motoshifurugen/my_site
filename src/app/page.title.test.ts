// トップページのタイトル（TitleAnimation）を 1 つだけ描く構成を固定する静的検査テスト
// （Issue #586 見た目の整理 5 / TDD 先行）。
//
// 変更前は PC 用（hidden md:block）とスマホ用（md:hidden）の 2 つを描き、幅で片方を隠していた。
// 1 つにした後も、PC で島とメッセージの横並びの上に全幅で出す見た目は変えない。
//
// page.tsx は CSS を import するコンポーネントを多く読み込むので node test から描画できない
// （page.image.test.ts と同じ）。typescript の構文木で JSX の入れ子を読み、契約を固定する。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は 2 つ描いているので RED、実装後に GREEN。

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

const source = readFileSync(new URL('./page.tsx', import.meta.url), 'utf8')
const sourceFile = ts.createSourceFile(
  'page.tsx',
  source,
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
)

function classNameTokens(element: ts.JsxOpeningLikeElement): string[] {
  const attribute = element.attributes.properties.find(
    (property): property is ts.JsxAttribute =>
      ts.isJsxAttribute(property) && property.name.getText() === 'className',
  )
  if (!attribute) return []
  assert.ok(
    attribute.initializer && ts.isStringLiteral(attribute.initializer),
    `className は文字列リテラル（${attribute.getText()}）`,
  )
  return attribute.initializer.text.split(/\s+/).filter(Boolean)
}

// TitleAnimation の描画箇所ごとに、外側の JSX 要素の className を近い順に集める。
function titleAnimationUses(): string[][][] {
  const uses: string[][][] = []
  const visit = (node: ts.Node): void => {
    if (
      (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) &&
      node.tagName.getText() === 'TitleAnimation'
    ) {
      const ancestors: string[][] = []
      const start = ts.isJsxOpeningElement(node)
        ? node.parent.parent
        : node.parent
      for (
        let current: ts.Node | undefined = start;
        current;
        current = current.parent
      ) {
        if (ts.isJsxElement(current)) {
          ancestors.push(classNameTokens(current.openingElement))
        }
      }
      uses.push(ancestors)
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return uses
}

const utilityOf = (token: string): string => token.split(':').at(-1)!

const uses = titleAnimationUses()

test('トップページ: タイトルの部品（TitleAnimation）を 1 つだけ描く', () => {
  // Given/When: page.tsx の JSX
  // Then: <TitleAnimation /> の描画箇所は 1 つ
  assert.equal(
    uses.length,
    1,
    `TitleAnimation の描画箇所が 1 つ（実際: ${uses.length}）`,
  )
})

test('トップページ: タイトルを画面幅で隠す切り替え（hidden・md:hidden など）で包まない', () => {
  // Given/When: TitleAnimation の外側の要素
  // Then: どの幅でも表示されるよう、外側に hidden（variant 付きを含む）を持たない
  for (const ancestors of uses) {
    for (const classes of ancestors) {
      assert.ok(
        !classes.some((token) => utilityOf(token) === 'hidden'),
        `外側の要素が hidden を持たない（実際: ${classes.join(' ')}）`,
      )
    }
  }
})

test('トップページ: タイトルを島とメッセージの横並び（flex）の中に置かず、PC でも上に全幅で出す', () => {
  // Given/When: TitleAnimation の外側の要素
  // Then: md:flex-row の行の中に入れると PC で島の横に並び見た目が変わるので、flex・grid の中に置かない
  for (const ancestors of uses) {
    for (const classes of ancestors) {
      assert.ok(
        !classes.some((token) =>
          ['flex', 'inline-flex', 'grid', 'inline-grid'].includes(
            utilityOf(token),
          ),
        ),
        `外側の要素が flex・grid を持たない（実際: ${classes.join(' ')}）`,
      )
    }
  }
})
