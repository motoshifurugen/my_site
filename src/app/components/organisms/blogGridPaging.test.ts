// blogGridPaging（BlogGrid が「もっと見る」で表示する記事と、ボタンを出すかを決める関数）の
// 単体テスト（Issue #667）。
//
// 切り出す前の BlogGrid は、表示件数 10 から始めてボタンを押すたびに 10 件増やし、
// 表示件数が記事数以上になったらボタンを消していた。その境目（0件・ちょうど10件・11件）を固定する。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import type { PostMeta } from '@/types/posts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BLOG_GRID_PAGE_SIZE,
  nextVisibleCount,
  paginatePosts,
} from './blogGridPaging'

const createPosts = (count: number): PostMeta[] =>
  Array.from({ length: count }, (_, index) => ({
    slug: `post-${index + 1}`,
    title: `タイトル${index + 1}`,
    date: '2025-01-01',
    tags: [],
  }))

test('paginatePosts: 記事が0件なら表示0件で、残りは無い', () => {
  // Given
  const posts = createPosts(0)
  // When
  const { visiblePosts, hasMore } = paginatePosts(posts, BLOG_GRID_PAGE_SIZE)
  // Then
  assert.deepEqual(visiblePosts, [])
  assert.equal(hasMore, false)
})

test('paginatePosts: 記事がちょうど10件なら表示10件で、残りは無い（ボタンを出さない）', () => {
  // Given
  const posts = createPosts(10)
  // When
  const { visiblePosts, hasMore } = paginatePosts(posts, BLOG_GRID_PAGE_SIZE)
  // Then
  assert.equal(visiblePosts.length, 10)
  assert.equal(hasMore, false)
})

test('paginatePosts: 記事が11件なら表示10件で、残りが有る', () => {
  // Given
  const posts = createPosts(11)
  // When
  const { visiblePosts, hasMore } = paginatePosts(posts, BLOG_GRID_PAGE_SIZE)
  // Then
  assert.equal(visiblePosts.length, 10)
  assert.equal(hasMore, true)
})

test('nextVisibleCount: 最初の表示件数から次へ進めると10件増える', () => {
  // Given
  const visibleCount = BLOG_GRID_PAGE_SIZE
  // When
  const next = nextVisibleCount(visibleCount)
  // Then
  assert.equal(next, 20)
})

test('paginatePosts: 記事が11件で表示件数を次へ進めたあとは表示11件で、残りは無い', () => {
  // Given
  const posts = createPosts(11)
  const visibleCount = nextVisibleCount(BLOG_GRID_PAGE_SIZE)
  // When
  const { visiblePosts, hasMore } = paginatePosts(posts, visibleCount)
  // Then
  assert.equal(visiblePosts.length, 11)
  assert.equal(hasMore, false)
})

test('paginatePosts: 表示する記事は元の配列の並びのまま先頭から取られる', () => {
  // Given
  const posts = createPosts(11)
  // When
  const { visiblePosts } = paginatePosts(posts, BLOG_GRID_PAGE_SIZE)
  // Then
  assert.deepEqual(
    visiblePosts.map((post) => post.slug),
    posts.slice(0, 10).map((post) => post.slug),
  )
})

test('paginatePosts: 元の記事の配列を書き換えない', () => {
  // Given
  const posts = createPosts(11)
  const before = posts.map((post) => ({ ...post }))
  // When
  paginatePosts(posts, BLOG_GRID_PAGE_SIZE)
  // Then
  assert.deepEqual(posts, before)
})
