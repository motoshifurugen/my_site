// MessageBoard（お知らせ欄）の刷新後スタイル契約を固定する単体テスト
// （Issue #224 UI刷新 2/3 / TDD 先行）。
//
// #224 は「新着情報」表組み風の罫線リストを、罫線なし＋余白＋淡い hover 背景の
// 今風リストへ更新する。カテゴリバッジは角ばったグレー（bg-gray px-4 py-1）から
// 淡色地＋濃色文字（#582 で角丸は札の rounded-tag）へ変え、blogUpdate=teal 系 / notification=orange 系で
// 色分けし、ダークモードにも対応する。日付は tabular-nums の小さめ二次色にする。
// 本テストはこれらの className 契約を静的マークアップ上で固定する。
//
// 既存の MessageBoard.test.tsx と同じく node 組み込み node:test と
// react-dom/server の renderToStaticMarkup、I18nProvider のみで構成する。
// MessageBoard は next/link を使わず素の <a> を描画するためリンクモックは不要。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は border-gray / bg-gray バッジのままのため RED、実装後に GREEN を期待する。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { I18nProvider } from '../../../i18n/context'
import { translations } from '../../../i18n/translations'
import MessageBoard from './MessageBoard'
import { announcementsData } from './MessageData'

function renderBoard(locale: 'ja' | 'en'): string {
  return renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <MessageBoard />
    </I18nProvider>,
  )
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// カテゴリ名を内包するバッジ <span> の class 属性を取り出す。
// 色分け（teal / orange）とバッジ形状（rounded-tag）をカテゴリ単位で検証するため。
function badgeClassForCategory(html: string, categoryText: string): string {
  const match = html.match(
    new RegExp(
      '<span class="([^"]*)"[^>]*>' + escapeRegExp(categoryText) + '</span>',
    ),
  )
  assert.ok(match, `カテゴリ「${categoryText}」のバッジ span が存在する`)
  return match![1]
}

interface RenderedTag {
  name: string
  classes: string[]
}

function renderedTags(html: string): RenderedTag[] {
  return [...html.matchAll(/<([a-z][a-z0-9]*)\b([^>]*)>/g)].map(
    ([, name, attrs]) => {
      const classAttr = attrs.match(/\sclass="([^"]*)"/)
      return {
        name,
        classes: classAttr ? classAttr[1].split(/\s+/).filter(Boolean) : [],
      }
    },
  )
}

// `md:my-16` や `dark:hover:bg-*` の variant を外し、どの値を指定しているかだけを見る。
const utilityOf = (token: string): string => token.split(':').at(-1)!

const verticalMarginTokens = (classes: string[]): string[] =>
  classes.filter((token) => /^-?m[ytb]?-/.test(utilityOf(token))).sort()

const paddingTokens = (classes: string[]): string[] =>
  classes.filter((token) => /^p[xytblrse]?-/.test(utilityOf(token))).sort()

// 文字の左端を内側へずらす指定。値 0（`p-0`・`m-0`）は字下げにならないので除く。
const horizontalInsetTokens = (classes: string[]): string[] =>
  classes.filter((token) => {
    const match = utilityOf(token).match(
      /^-?(?:p|px|pl|pr|ps|pe|m|mx|ml|mr|ms|me)-(.+)$/,
    )
    return match !== null && match[1] !== '0'
  })

const isRow = (tag: RenderedTag): boolean =>
  tag.classes.some((token) => token.startsWith('hover:bg-'))

function boardBox(html: string): RenderedTag {
  const [box] = renderedTags(html)
  assert.ok(box, 'お知らせ欄の面の要素が存在する')
  return box
}

test('MessageBoard: 罫線区切り（border-gray）を廃止する', () => {
  // Given/When: お知らせ欄を描画する
  const html = renderBoard('ja')
  // Then: 2000 年代風の罫線区切りに使われていた border-gray が残っていない
  assert.ok(!html.includes('border-gray'), 'border-gray を含まない')
})

test('MessageBoard: 行区切りを淡い hover 背景で表現する', () => {
  // Given/When: お知らせ欄を描画する
  const html = renderBoard('ja')
  // Then: 罫線に代えて hover 時の背景変化で区切る
  assert.match(html, /hover:bg-/, 'hover:bg- を含む')
})

test('MessageBoard: カテゴリバッジ（札）を rounded-tag にする', () => {
  // Given/When: お知らせ欄を描画する
  const html = renderBoard('ja')
  // Then: 両カテゴリのバッジが札のトークン rounded-tag（6px）になり、丸ピル型をやめる
  const notification = badgeClassForCategory(
    html,
    translations.ja.announcements.categories.notification,
  )
  const blogUpdate = badgeClassForCategory(
    html,
    translations.ja.announcements.categories.blogUpdate,
  )
  assert.match(notification, /\brounded-tag\b/, 'notification が rounded-tag')
  assert.match(blogUpdate, /\brounded-tag\b/, 'blogUpdate が rounded-tag')
  assert.doesNotMatch(
    notification,
    /\brounded-full\b/,
    'notification が rounded-full でない',
  )
  assert.doesNotMatch(
    blogUpdate,
    /\brounded-full\b/,
    'blogUpdate が rounded-full でない',
  )
})

test('MessageBoard: お知らせ欄の面を rounded-surface、行（押す所）を rounded-press にする', () => {
  // Given/When: お知らせ欄を描画する
  const html = renderBoard('ja')
  // Then: 面は 12px、hover で背景が付く行は 10px で、旧 rounded-md（6px）は残さない
  assert.match(html, /\brounded-surface\b/, 'rounded-surface を含む')
  assert.match(html, /\brounded-press\b/, 'rounded-press を含む')
  assert.doesNotMatch(html, /\brounded-md\b/, 'rounded-md を含まない')
})

test('MessageBoard: お知らせ欄の上下の余白を section と同じスマホ 48px（my-12）・PC 64px（md:my-16）にする', () => {
  // Given/When: お知らせ欄を描画する
  const box = boardBox(renderBoard('ja'))
  // Then: 上下の外の余白は my-12 と md:my-16 だけで、旧 my-20（80px）や上下どちらかだけの指定を残さない
  assert.deepEqual(
    verticalMarginTokens(box.classes),
    ['md:my-16', 'my-12'],
    `面の上下の余白が my-12 md:my-16 だけ（実際: ${box.classes.join(' ')}）`,
  )
})

test('MessageBoard: お知らせ欄の面を section にしない（section の内側の余白 py-12 を足さない）', () => {
  // Given/When: お知らせ欄を描画する
  const html = renderBoard('ja')
  // Then: globals.css の section は container・px-4・py-12 md:py-16 を持つので、面を section にすると内側が広がる
  assert.equal(boardBox(html).name, 'div', '面は div')
  assert.doesNotMatch(html, /<section\b/, 'section を含まない')
})

test('MessageBoard: お知らせ欄の内側の余白は面の p-4（16px）の 1 段だけにする', () => {
  // Given/When: お知らせ欄を描画する
  const box = boardBox(renderBoard('ja'))
  // Then: 字下げの基準になる面の内側の余白は p-4 だけ（py-* で内側を広げない）
  assert.deepEqual(
    paddingTokens(box.classes),
    ['p-4'],
    `面の内側の余白が p-4 だけ（実際: ${box.classes.join(' ')}）`,
  )
})

test('MessageBoard: 見出し・一覧・各行は左右の字下げを足さず、文字の左端を面の内側の余白にそろえる', () => {
  // Given/When: お知らせ欄を描画する
  const tags = renderedTags(renderBoard('ja'))
  const between = tags.filter(
    (tag) =>
      tag.name === 'h3' || tag.name === 'ul' || tag.name === 'li' || isRow(tag),
  )
  assert.equal(
    between.filter((tag) => tag.name === 'h3').length,
    1,
    '見出しが 1 つ',
  )
  assert.equal(
    between.filter(isRow).length,
    announcementsData.length,
    'お知らせの件数だけ行がある',
  )
  // Then: どの要素も左右の padding・margin を持たない（値 0 は除く）。どの幅でも見出しと日付の左端が同じ
  for (const tag of between) {
    assert.deepEqual(
      horizontalInsetTokens(tag.classes),
      [],
      `${isRow(tag) ? '行' : tag.name} が左右の字下げを持たない（実際: ${tag.classes.join(' ')}）`,
    )
  }
})

test('MessageBoard: 各行の上下の余白は py-4（16px）にする', () => {
  // Given/When: お知らせ欄を描画する
  const rows = renderedTags(renderBoard('ja')).filter(isRow)
  assert.equal(
    rows.length,
    announcementsData.length,
    'お知らせの件数だけ行がある',
  )
  // Then: 行の余白は上下 16px だけで、左右の余白はない
  for (const row of rows) {
    assert.deepEqual(
      paddingTokens(row.classes),
      ['py-4'],
      `行の余白が py-4 だけ（実際: ${row.classes.join(' ')}）`,
    )
  }
})

test('MessageBoard: 旧グレーバッジ（bg-gray）を残さない', () => {
  // Given/When: お知らせ欄を描画する
  const html = renderBoard('ja')
  // Then: 淡色地バッジへ刷新され、角ばったグレー地は使われていない
  assert.ok(!html.includes('bg-gray'), 'bg-gray を含まない')
})

test('MessageBoard: blogUpdate バッジは teal 系の淡トーンにする', () => {
  // Given/When: お知らせ欄を描画する
  const html = renderBoard('ja')
  // Then: ブログ更新カテゴリは teal 系トークンで色分けされる
  const badge = badgeClassForCategory(
    html,
    translations.ja.announcements.categories.blogUpdate,
  )
  assert.match(badge, /teal/, 'teal 系トークンを含む')
})

test('MessageBoard: notification バッジは orange 系の淡トーンにする', () => {
  // Given/When: お知らせ欄を描画する
  const html = renderBoard('ja')
  // Then: お知らせカテゴリは orange 系トークンで色分けされる
  const badge = badgeClassForCategory(
    html,
    translations.ja.announcements.categories.notification,
  )
  assert.match(badge, /orange/, 'orange 系トークンを含む')
})

test('MessageBoard: カテゴリごとにバッジのクラスを変える（色分け）', () => {
  // Given/When: お知らせ欄を描画する
  const html = renderBoard('ja')
  // Then: blogUpdate と notification のバッジ className が異なる
  const notification = badgeClassForCategory(
    html,
    translations.ja.announcements.categories.notification,
  )
  const blogUpdate = badgeClassForCategory(
    html,
    translations.ja.announcements.categories.blogUpdate,
  )
  assert.notEqual(notification, blogUpdate, 'カテゴリ別に異なるバッジ配色')
})

test('MessageBoard: バッジはダークモード配色（dark:）に対応する', () => {
  // Given/When: お知らせ欄を描画する
  const html = renderBoard('ja')
  // Then: 両カテゴリのバッジにダーク用 variant が付く（ダークで破綻させない）
  const notification = badgeClassForCategory(
    html,
    translations.ja.announcements.categories.notification,
  )
  const blogUpdate = badgeClassForCategory(
    html,
    translations.ja.announcements.categories.blogUpdate,
  )
  assert.match(notification, /dark:/, 'notification に dark: variant')
  assert.match(blogUpdate, /dark:/, 'blogUpdate に dark: variant')
})

test('MessageBoard: 日付を tabular-nums で桁揃えする', () => {
  // Given/When: お知らせ欄を描画する
  const html = renderBoard('ja')
  // Then: 日付は等幅数字で小さめ二次色にする
  assert.match(html, /tabular-nums/, 'tabular-nums を含む')
})

test('MessageBoard: 既存のお知らせ本文・リンクは維持する', () => {
  // Given/When: お知らせ欄を描画する（機能・表示件数は不変）
  const html = renderBoard('ja')
  // Then: 刷新後もタイトルと link 付きお知らせの linkText を描画する
  assert.ok(
    html.includes(translations.ja.announcements.items['2025-04-22'].title),
    'お知らせタイトルを描画する',
  )
  assert.ok(
    html.includes(translations.ja.announcements.items['2025-04-22'].linkText),
    'link 付きお知らせの linkText を描画する',
  )
})
