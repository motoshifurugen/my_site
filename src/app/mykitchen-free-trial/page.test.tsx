// 台所図鑑の紹介ページ（src/app/mykitchen-free-trial/page.tsx）の単体テスト（Issue #485）。
//
// 確かめること:
//   - 例外なしで描画できる
//   - metadata の title と description が空でない文字列
//   - App Store と Google Play の URL を href に出す
//   - 利用規約・プライバシーポリシー・特定商取引法の内部リンクを href に出し、
//     リンク先の src/app/my-kitchen/<名前>/page.tsx がある
//
// 書き方は src/app/yomoyo/page.test.tsx に合わせる（node:test と renderToStaticMarkup のみ）。
// page は next/link に依存するため、resolve フックで素の <a> を返すモックへ
// 差し替えてから動的 import する。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { register } from 'node:module'
import { before, test } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// next/link は AppRouter のコンテキストに依存するため、href と children だけを
// 反映する素の <a> へ差し替える。data: URL のモジュールは bare specifier 'react' を
// 解決できないので import せず、テストが置く globalThis.React を使う。
const linkMock =
  'data:text/javascript,' +
  encodeURIComponent(
    "export default function Link(props){return React.createElement('a', {href: props.href}, props.children)}",
  )

const resolveHook = `
export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'next/link') {
    return { url: ${JSON.stringify(linkMock)}, shortCircuit: true }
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

// page.tsx の定数は export されていないので、ストアの URL はここに書く。
const APP_STORE_URL = 'https://apps.apple.com/jp/app/id6759046465'
const PLAY_URL =
  'https://play.google.com/store/apps/details?id=com.furugenisland.mykitchen'

const LEGAL_PAGES = ['terms', 'privacy', 'legal'] as const

let MyKitchenFreeTrialPage: React.FC
let metadata: { title?: unknown; description?: unknown }

before(async () => {
  const mod = await import('./page')
  MyKitchenFreeTrialPage = mod.default
  metadata = mod.metadata
})

function renderPage(): string {
  return renderToStaticMarkup(<MyKitchenFreeTrialPage />)
}

test('mykitchen-free-trial/page: 例外なしで描画できる', () => {
  // Given/When/Then: Server Component のページが SSR 描画で throw しない
  assert.doesNotThrow(() => renderPage())
})

test('mykitchen-free-trial/page: metadata.title が空でない文字列', () => {
  // Given: 検索から入る人向けに metadata を export する
  // When/Then: title は文字列で、空ではない
  assert.equal(typeof metadata.title, 'string')
  assert.ok((metadata.title as string).length > 0)
})

test('mykitchen-free-trial/page: metadata.description が空でない文字列', () => {
  // Given: 検索から入る人向けに metadata を export する
  // When/Then: description は文字列で、空ではない
  assert.equal(typeof metadata.description, 'string')
  assert.ok((metadata.description as string).length > 0)
})

test('mykitchen-free-trial/page: App Store の URL を href に出す', () => {
  // Given/When: ページを描画する
  const html = renderPage()
  // Then: App Store のアプリページへのリンクを含む
  assert.ok(
    html.includes(`href="${APP_STORE_URL}"`),
    `href="${APP_STORE_URL}" が出力に含まれる`,
  )
})

test('mykitchen-free-trial/page: Google Play の URL を href に出す', () => {
  // Given/When: ページを描画する
  const html = renderPage()
  // Then: Google Play のアプリページへのリンクを含む
  assert.ok(
    html.includes(`href="${PLAY_URL}"`),
    `href="${PLAY_URL}" が出力に含まれる`,
  )
})

for (const name of LEGAL_PAGES) {
  test(`mykitchen-free-trial/page: /my-kitchen/${name} への内部リンクを href に出す`, () => {
    // Given/When: ページを描画する
    const html = renderPage()
    // Then: /my-kitchen/<名前> へのリンクを含む
    assert.ok(
      html.includes(`href="/my-kitchen/${name}"`),
      `href="/my-kitchen/${name}" が出力に含まれる`,
    )
  })

  test(`mykitchen-free-trial/page: リンク先 src/app/my-kitchen/${name}/page.tsx がある`, () => {
    // リンクだけ残ってリンク先のページが消えたり移ったりしたら落とす。
    // Given: 内部リンク /my-kitchen/<名前> に対応するページファイル
    const file = new URL(`../my-kitchen/${name}/page.tsx`, import.meta.url)
    // When/Then: そのファイルがある
    assert.ok(existsSync(file), `src/app/my-kitchen/${name}/page.tsx がある`)
  })
}
