// sitemap.xml を生成する metadata ルートの route segment config を固定する単体テスト
// （Issue #173 / TDD 先行）。
//
// Next 16 の output: export（CI の GitHub Pages ビルド）では、sitemap.ts が
// dynamic = 'force-static' を公開していないとページデータの収集で止まる。
// robots.ts と blog/search-index.json/route.ts も同じ書き方をとる。
//
// Issue #464 で sitemap() の戻り値（URL の並びと記事の lastModified）も固定する。
// 記事は src/posts の実ファイルを読むので、期待値も同じ getAllPosts() から作り、
// 記事の追加・削除でテストを書き換えずに済むようにする。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は dynamic を公開していないため RED、実装後に GREEN。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getAllPosts } from './api/utils/getPostData'
import * as sitemapRoute from './sitemap'

const sitemap = sitemapRoute.default

test('sitemap: dynamic を force-static にして、output: export のビルドで書き出す', () => {
  // Given/When: sitemap.ts が公開する route segment config
  // Then: ビルド時に静的な sitemap.xml として書き出される
  assert.equal(sitemapRoute.dynamic, 'force-static')
})

test('sitemap: 先頭5件は固定ページの絶対 URL をこの順で並べる', async () => {
  // Given/When: Next がビルド時に呼ぶ sitemap() の戻り値
  const result = await sitemap()
  // Then: basePath 込みの絶対 URL が /、/profile、/blog、/skills、/contact の順
  assert.deepEqual(
    result.slice(0, 5).map((entry) => entry.url),
    [
      'https://furugen-island.com/my_site/',
      'https://furugen-island.com/my_site/profile',
      'https://furugen-island.com/my_site/blog',
      'https://furugen-island.com/my_site/skills',
      'https://furugen-island.com/my_site/contact',
    ],
  )
})

test('sitemap: 6件目からは getAllPosts() の記事 URL を件数も順も同じに並べる', async () => {
  // Given: 公開記事の一覧（空だと比較が何も確かめないので1本以上あること）
  const posts = await getAllPosts()
  assert.ok(posts.length > 0, 'getAllPosts() が記事を1本以上返す')
  // When
  const result = await sitemap()
  // Then
  assert.deepEqual(
    result.slice(5, 5 + posts.length).map((entry) => entry.url),
    posts.map((post) => `https://furugen-island.com/my_site/blog/${post.slug}`),
  )
})

test('sitemap: date のある記事の lastModified は date を ISO 形式にした値', async () => {
  // Given: date を持つ公開記事
  const posts = await getAllPosts()
  const datedPosts = posts
    .map((post, index) => ({ post, index }))
    .filter(({ post }) => post.date)
  assert.ok(datedPosts.length > 0, 'date を持つ記事が1本以上ある')
  // When
  const result = await sitemap()
  // Then: 記事は固定5ページの後ろに getAllPosts() の順で並ぶので 5 + index 番目
  for (const { post, index } of datedPosts) {
    const entry = result[5 + index]
    assert.equal(
      entry.url,
      `https://furugen-island.com/my_site/blog/${post.slug}`,
    )
    assert.equal(entry.lastModified, new Date(post.date).toISOString())
  }
})

test('sitemap: 記事の後ろに台所図鑑の紹介ページを1件だけ置く', async () => {
  // Given/When: Next がビルド時に呼ぶ sitemap() の戻り値と公開記事の数
  const posts = await getAllPosts()
  const result = await sitemap()
  // Then: 固定5ページ＋記事の後ろに紹介ページが1件ある
  assert.deepEqual(
    result.slice(5 + posts.length).map((entry) => entry.url),
    ['https://furugen-island.com/my_site/mykitchen-free-trial'],
  )
})
