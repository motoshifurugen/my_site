// リンクの埋め込みの見た目（Issue #585 見た目の整理 4 / TDD 先行）の契約を固定する単体テスト。
//
// #585 はモック README「観点ごとの問題」の EmbedArticle.module.css:2（埋め込みの枠）を直し、
// 0.5px の枠をやめて、白い記事の面の上の灰色の面（#F6F6F6）にする。
// 引用は灰色の面なので、その中の埋め込みは README の面の分け方（灰の上は白）どおり白にする。
// 角丸 12px（面）は border-radius-tokens.test.ts が固定しているので、ここでは見ない。
// ホバーで背景が変わることは今の振る舞いなので、灰色にしたあとも見分けられる色にする。
//
// CSS の文字列ではなく、本番と同じ tailwind（theme() を解決）で処理した CSS を読む。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は枠があり、背景が白（#fff）のため RED、実装後に GREEN。

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'
import config from '../../../../tailwind.config'

const CSS_URL = new URL('./EmbedArticle.module.css', import.meta.url)

const compileCss = async (fileUrl: URL): Promise<postcss.Root> =>
  (
    await postcss([
      tailwindcss({ ...config, content: [{ raw: '', extension: 'html' }] }),
    ]).process(readFileSync(fileUrl, 'utf8'), { from: fileURLToPath(fileUrl) })
  ).root

const declsOf = (
  root: postcss.Root,
  selector: string,
): postcss.Declaration[] => {
  const decls: postcss.Declaration[] = []
  root.walkRules((rule) => {
    if (!rule.selectors.includes(selector)) return
    rule.walkDecls((decl) => {
      decls.push(decl)
    })
  })
  return decls
}

const backgroundOf = (decls: postcss.Declaration[]): string | undefined =>
  decls.reduce<string | undefined>(
    (found, decl) =>
      decl.prop === 'background' || decl.prop === 'background-color'
        ? decl.value.trim().toUpperCase()
        : found,
    undefined,
  )

let root: postcss.Root
before(async () => {
  root = await compileCss(CSS_URL)
})

test('EmbedArticle.module.css: 埋め込みの外枠に線を引かない', () => {
  // Given/When: 埋め込みの外側の箱の border 系の宣言（角丸は線ではない。none と 0 は線を引かない）
  const borders = declsOf(root, '.embedArticle_container')
    .filter(
      (decl) =>
        /^border(-|$)/.test(decl.prop) &&
        !/radius/.test(decl.prop) &&
        !/^(none|0(px)?|hidden)$/.test(decl.value.trim()),
    )
    .map((decl) => `${decl.prop}: ${decl.value}`)
  // Then: ない
  assert.deepEqual(borders, [])
})

test('EmbedArticle.module.css: 埋め込みを灰色（#F6F6F6）の面にする', () => {
  // Given/When: 埋め込みのリンク（面の全体を覆う）の背景
  // Then: 白い記事の面の上の灰色
  assert.equal(backgroundOf(declsOf(root, '.embedArticleCard_link')), '#F6F6F6')
})

test('EmbedArticle.module.css: ホバーの面は、同じ記事の灰色のリンク面と同じ teal-50 にする', () => {
  // Given/When: ホバーの背景
  // Then: 共有・関連記事のリンク面（hover:bg-teal-50）と同じ色。
  //       今の rgba(246, 246, 246, 0.8) は新しい背景 #F6F6F6 とほぼ同じ色で、ホバーが見えなくなる
  assert.equal(
    backgroundOf(declsOf(root, '.embedArticleCard_link:hover')),
    '#E7F4F2',
  )
})

test('EmbedArticle.module.css: 引用（灰色の面）の中の埋め込みは白の面にする', () => {
  // Given/When: 引用の中の埋め込みのリンクの背景
  // Then: README の面の分け方（灰の上は白）どおり白。#F6F6F6 のままだと引用の面と見分けられない
  assert.equal(
    backgroundOf(declsOf(root, 'blockquote .embedArticleCard_link')),
    '#FFFFFF',
  )
})
