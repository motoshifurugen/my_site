// 角丸の 4 段トークン（Issue #582 見た目の整理 1 / TDD 先行）の契約を固定する単体テスト。
//
// #582 は tailwind.config.ts の borderRadius に surface 12px・press 10px・tag 6px・bar 4px を
// 足し、面・押す所・札・棒の角丸をこの 4 つにまとめる。丸（rounded-full）はいまのまま残す
// （モック README「決めた数値」の「角丸・丸 50%… いまのまま」）。
//
// config の形ではなく、tailwind が実際に生成するユーティリティの border-radius を見る。
// 既定の borderRadius を上書きすると rounded-full が消えるので、それも生成結果で確かめる。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。
// 実装前は rounded-surface などが生成されないため RED、実装後に GREEN。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'
import config from '../tailwind.config'

// 指定したクラスだけを content に置き、生成されたユーティリティの border-radius を集める。
const generatedRadius = async (
  classNames: string[],
): Promise<Map<string, string>> => {
  const result = await postcss([
    tailwindcss({
      ...config,
      content: [{ raw: classNames.join(' '), extension: 'html' }],
    }),
  ]).process('@tailwind utilities;', { from: undefined })
  const radius = new Map<string, string>()
  result.root.walkDecls('border-radius', (decl) => {
    const rule = decl.parent
    assert.ok(rule && rule.type === 'rule', 'border-radius は rule の中にある')
    radius.set((rule as postcss.Rule).selector, decl.value)
  })
  return radius
}

const TOKENS = [
  ['rounded-surface', '12px', '面'],
  ['rounded-press', '10px', '押す所'],
  ['rounded-tag', '6px', '札'],
  ['rounded-bar', '4px', '棒'],
] as const

for (const [className, expected, role] of TOKENS) {
  test(`borderRadius: ${role}の ${className} は ${expected} になる`, async () => {
    // Given/When: そのクラスだけを使うソースで CSS を生成する
    const radius = await generatedRadius([className])
    // Then: ユーティリティが生成され、border-radius が決めた値になる
    assert.equal(radius.get(`.${className}`), expected)
  })
}

test('borderRadius: 丸の rounded-full は 9999px のまま残る', async () => {
  // Given/When: 4 段のトークンと rounded-full を一緒に使うソースで CSS を生成する
  const radius = await generatedRadius(['rounded-surface', 'rounded-full'])
  // Then: 既定の borderRadius を上書きせず、丸は tailwind 既定の 9999px で生成される
  assert.equal(radius.get('.rounded-full'), '9999px')
  assert.equal(radius.get('.rounded-surface'), '12px')
})
