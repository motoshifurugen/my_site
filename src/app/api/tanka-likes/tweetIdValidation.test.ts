// Issue #394 / TDD 先行: /api/tanka-likes の tweetId を検査する純粋関数の契約を固定する。
//
// tanka_likes.tweet_id は BIGINT なので、上限 9223372036854775807 を超える値は Supabase へ渡さない。
// parseTweetId は数字だけで値が上限以下の文字列を元の文字列のまま返し、ほかは null を返す。
//
// 実行: `npm test`（node --import tsx --test）。実装前は import で RED、実装後に GREEN。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MAX_TWEET_ID, parseTweetId } from './tweetIdValidation'

test('上限: MAX_TWEET_ID は BIGINT の最大値の文字列', () => {
  assert.equal(MAX_TWEET_ID, '9223372036854775807')
})

for (const [label, rawTweetId] of [
  ['上限ちょうど', '9223372036854775807'],
  ['上限より 1 小さい値', '9223372036854775806'],
  ['Number にすると精度が落ちる 19 桁', '1234567890123456789'],
  ['18 桁の最大値', '999999999999999999'],
  ['1 桁', '1'],
  ['0', '0'],
  ['先頭が 0 の値', '007'],
  ['0 だけを 20 個並べた値', '0'.repeat(20)],
  ['先頭に 0 を足して 20 桁にした上限', '09223372036854775807'],
] as const) {
  test(`parseTweetId: ${label}（${rawTweetId}）は文字列のまま返す`, () => {
    // Given: 数字だけで、値が上限以下の文字列
    // When: 検査する
    // Then: 先頭の 0 も含めて、渡した文字列をそのまま返す
    assert.equal(parseTweetId(rawTweetId), rawTweetId)
  })
}

for (const [label, rawTweetId] of [
  ['上限より 1 大きい値', '9223372036854775808'],
  ['19 桁の最大値', '9999999999999999999'],
  ['20 桁の最小値', '10000000000000000000'],
  ['20 桁の数字', '12345678901234567890'],
  ['先頭に 0 を足した上限超え', '09223372036854775808'],
  ['100 桁の数字', '9'.repeat(100)],
] as const) {
  test(`parseTweetId: ${label}（${rawTweetId}）は拒否する`, () => {
    // Given: 数字だけで、値が上限を超える文字列
    // When: 検査する
    // Then: null を返す
    assert.equal(parseTweetId(rawTweetId), null)
  })
}

for (const [label, rawTweetId] of [
  ['空文字', ''],
  ['数字以外を含む値（12a）', '12a'],
  ['負号付き（-1）', '-1'],
  ['正号付き（+1）', '+1'],
  ['小数（1.5）', '1.5'],
  ['指数表記（1e3）', '1e3'],
  ['16 進表記（0x10）', '0x10'],
  ['全角数字', '１２３'],
  ['先頭の空白', ' 123'],
  ['末尾の空白', '123 '],
  ['先頭の改行', '\n123'],
  ['末尾の改行', '123\n'],
] as const) {
  test(`parseTweetId: ${label}は拒否する`, () => {
    // Given: 数字だけではない文字列
    // When: 検査する
    // Then: 空白や改行を取り除いて通すことなく、null を返す
    assert.equal(parseTweetId(rawTweetId), null)
  })
}

for (const [label, rawTweetId] of [
  ['null（クエリに無い）', null],
  ['undefined（body に無い）', undefined],
  ['数値', 123],
  ['配列', ['123']],
  ['オブジェクト', { id: '123' }],
  ['boolean', true],
] as const) {
  test(`parseTweetId: 文字列でない値（${label}）は拒否する`, () => {
    // Given: 文字列でない値
    // When: 検査する
    // Then: 文字列に変換して通すことなく、null を返す
    assert.equal(parseTweetId(rawTweetId), null)
  })
}
