// highlightCode（記事のコードを prism でハイライト済み HTML に変える関数）の単体テスト（Issue #446）。
// php の文法はハイライト時に prism-markup-templating を呼ぶので、その import が無いと TypeError で落ちる。
// highlightCode.ts からこの import が消えたら php のケースで気づける。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { highlightCode } from './highlightCode'

const TOKEN = /class="token /

const HIGHLIGHTED_CASES: ReadonlyArray<readonly [string, string]> = [
  // prism-markup-templating の import が無いと、ここで TypeError になって fail する
  ['php', '<?php echo $a; ?>'],
  ['typescript', 'const x: number = 1'],
  ['json', '{"a": 1}'],
  ['python', 'def f(): return 1'],
  ['bash', 'echo hello'],
]

for (const [language, code] of HIGHLIGHTED_CASES) {
  test(`highlightCode: ${language} のコードは prism トークンでハイライトされる`, () => {
    // Given: 記事で使う、文法を登録済みの言語のコード
    // When: highlightCode に渡す
    const out = highlightCode(code, language)
    // Then: prism のトークン span が含まれる
    assert.match(out, TOKEN)
  })
}

test('highlightCode: 大文字の言語名(HTML)は小文字にして文法を引く', () => {
  // Given: 記事にある大文字の言語名 HTML
  // When: highlightCode に渡す
  const out = highlightCode('<div></div>', 'HTML')
  // Then: html の文法でハイライトされる
  assert.match(out, TOKEN)
})

test('highlightCode: 文法の無い言語(zsh)は & < > をエスケープして返す', () => {
  // Given: prism に文法の無い zsh、かつ HTML の特殊文字を含むコード
  // When: highlightCode に渡す
  const out = highlightCode('a & <b> c', 'zsh')
  // Then: 3文字すべてが実体参照に置き換わり、ほかは変わらない。
  // & を後に置き換えると &lt; の & まで置き換わるので、完全一致で置き換え順も固定する
  assert.equal(out, 'a &amp; &lt;b&gt; c')
})

test('highlightCode: 文法の無い言語(zsh)はトークン span を付けない', () => {
  // Given: prism に文法の無い zsh
  // When: highlightCode に渡す
  const out = highlightCode('a & <b> c', 'zsh')
  // Then: token span は付かない
  assert.doesNotMatch(out, TOKEN)
})

test('highlightCode: 文法の無い言語はエスケープ済みの文字列をもう一度エスケープする', () => {
  // Given: すでに実体参照になっている文字列
  // When: 文法の無い zsh として highlightCode に渡す
  const out = highlightCode('&lt;', 'zsh')
  // Then: 実体参照を見分けて素通しせず、& を置き換えて &amp;lt; にする
  assert.equal(out, '&amp;lt;')
})
