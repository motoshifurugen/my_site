// robots.txt を生成する metadata ルート（Issue #19 SEO 改善 / TDD 先行）の契約を固定する単体テスト。
//
// src/app/robots.ts は Next の規約どおり robots.txt を静的に生成する。
// 全クローラーに全体を許可し、既存 sitemap.ts が出す sitemap.xml の絶対 URL を知らせる。
// robots.txt が知らせるサイトと、sitemap.xml に並ぶ URL のサイトが食い違わないことも確かめる。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は src/app/robots.ts が無いため import エラーで RED、実装後に GREEN。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SITE_URL } from '../config/site'
import * as robotsRoute from './robots'
import sitemap from './sitemap'

const robots = robotsRoute.default

test('robots: dynamic を force-static にして、ビルド時に書き出す', () => {
  // Given/When: robots.ts が公開する route segment config
  // Then: リクエストごとに作らず、ビルド時に robots.txt を書き出す
  assert.equal(robotsRoute.dynamic, 'force-static')
})

test('robots: 全クローラーに全体のクロールを許可し、sitemap の絶対 URL を知らせる', () => {
  // Given/When: Next がビルド時に呼ぶ robots() の戻り値
  const result = robots()
  // Then: Disallow を持たず、sitemap は basePath 込みの絶対 URL
  assert.deepEqual(result, {
    rules: { userAgent: '*', allow: '/' },
    sitemap: 'https://furugen-island.com/my_site/sitemap.xml',
  })
})

test('robots: sitemap の URL は SITE_URL から組み立てる', () => {
  // Given/When
  const result = robots()
  // Then: サイト URL の定義を 1 か所に保つ
  assert.equal(result.sitemap, `${SITE_URL}/sitemap.xml`)
})

test('robots: sitemap.xml に並ぶ URL はすべて robots.txt と同じ SITE_URL の下にある', async () => {
  // Given/When: Next がビルド時に呼ぶ sitemap() の戻り値
  const entries = await sitemap()
  // Then: どの URL も SITE_URL の下を指す
  assert.ok(entries.length > 0, 'sitemap() が 1 件以上返す')
  for (const entry of entries) {
    assert.ok(
      entry.url.startsWith(`${SITE_URL}/`),
      `${entry.url} が ${SITE_URL}/ で始まる`,
    )
  }
})
