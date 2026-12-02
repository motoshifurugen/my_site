// Issue #418: githubLikes.ts の純粋関数 parseLikeCount と likeIssueTitle の挙動を固定する。
//
// route.test.mjs は githubLikes をモックに差し替えるので、本物の関数を通らない。
// このテストは本物のモジュールを import して、Issue の body からいいね数への変換と、
// slug から Issue タイトルへの変換を確かめる。
// 負の数（'-3'）の扱いは Issue #418 では決めないので、ここでは確かめない。
//
// 実行: `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { likeIssueTitle, parseLikeCount } from './githubLikes'

for (const [label, body, expected] of [
  ['数だけの body', '5', 5],
  ['前後に空白と改行がある body', ' 7\n', 7],
  ['数でない body', 'abc', 0],
  ['空の body', '', 0],
  ['数のあとに文字が続く body', '12abc', 12],
  ['指数表記の body（e 以降を捨てる）', '1e3', 1],
] as const) {
  test(`parseLikeCount: ${label} ${JSON.stringify(body)} は ${expected} を返す`, () => {
    // Given: GitHub Issue の body
    // When: いいね数に変換する
    // Then: 先頭の整数部分を返し、整数が読めなければ 0 を返す
    assert.equal(parseLikeCount(body), expected)
  })
}

test("likeIssueTitle: slug の前に 'likes-' を付ける", () => {
  // Given: 記事の slug
  // When: Issue タイトルを作る
  // Then: 'likes-' + slug を返す
  assert.equal(likeIssueTitle('create_my_site'), 'likes-create_my_site')
})
