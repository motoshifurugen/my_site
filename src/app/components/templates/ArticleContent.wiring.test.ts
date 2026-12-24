// 記事本文カードの余白と段落の配線を固定する回帰テスト（Issue #232・#585）。
//
// (1) 本文カードの余白と面（#585 で更新）
//   - 640px 未満（スマホ）は、記事の白い面を画面の端まで広げ、左右 20px（px-5）にする。
//     面は page の section（container px-4）の内側にあるので、外側の wrapper の -mx-4 で
//     section の左右 16px を打ち消し、w-full を外して auto 幅で広げる（sm:mx-0 sm:w-full で戻す）。
//     端まで広げた面に角丸と影を付けると角が地の色で欠けて見えるので、sm 以上だけに付ける。
//   - 上 24px（pt-6）・下 48px（pb-12）、sm〜md の左右 24px（sm:px-6）、md 以上の md:p-10・xl:px-16 は
//     いまの値のまま（#232 で決めた値）。
// (2) 段落（#232）
//   - codeBlockComponents が MDX の p を <div> へ置き換えるので、その div に styles.articleParagraph を
//     付けて段落のスタイルを効かせる。段落の間 16px・行の高さ 1.9 の値は ArticleContent.style.test.ts で
//     コンパイル後の CSS から確かめる。
//
// ArticleContent は MDXRemote（next-mdx-remote/rsc, async Server Component）を含むため
// renderToStaticMarkup で同期描画できず、CSS Module もテストでは {} にモックされ
// styles.articleParagraph が空になる。よって markup 経由の検証は不可能で、
// ArticleList.wiring.test.ts / font-noto-sans-wiring.test.ts と同じくソースの静的検査で
// 契約を固定する。クラスの並び順は Prettier が変えるので、集合として比べる。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const tsx = readFileSync(
  new URL('./ArticleContent.tsx', import.meta.url),
  'utf8',
)
const css = readFileSync(
  new URL('./ArticleContent.module.css', import.meta.url),
  'utf8',
)

// 本文カード div の className（${styles.articleContent} を含む唯一の template literal）を抽出する。
// これに絞ることで、コードブロック等の無関係な className への誤検出を避ける。
function cardClassName(source: string): string {
  const match = source.match(
    /className=\{`([^`]*\$\{styles\.articleContent\}[^`]*)`\}/,
  )
  assert.ok(
    match,
    '本文カード div の className（styles.articleContent を含む）が抽出できる',
  )
  return match![1]
}

// className の中で、指定したユーティリティ（variant を外した名前）に当たるクラスを並べ替えて返す。
function classesOf(className: string, utility: RegExp): string[] {
  return className
    .split(/\s+/)
    .filter((cls) => !cls.startsWith('$'))
    .filter((cls) => utility.test(cls.slice(cls.lastIndexOf(':') + 1)))
    .sort()
}

// 本文カードを包む外側の wrapper の className を抽出する（間の JSX コメントは読み飛ばす）。
function wrapperClassName(source: string): string {
  const match = source.match(
    /<div className="([^"]*)">\s*(?:\{\/\*[\s\S]*?\*\/\}\s*)*<div\s+className=\{`[^`]*\$\{styles\.articleContent\}/,
  )
  assert.ok(match, '本文カードのすぐ外側の div の className が抽出できる')
  return match![1]
}

// --- (1) 本文カードの余白と面 ---

test('ArticleContent: 本文カードの余白・角丸・影は、スマホで左右 20px・角丸と影なし、sm 以上でいまの値にする', () => {
  // Given: 本文カード div の className
  const card = cardClassName(tsx)
  // When: 余白（p*）・角丸・影のクラスを取り出す
  const surface = classesOf(card, /^(p[xytblrse]?-|rounded|shadow)/)
  // Then: スマホは左右 px-5（20px）・上 pt-6・下 pb-12 で角丸と影なし。
  //       sm 以上で左右 24px と角丸 12px・影、md 以上は md:p-10・xl:px-16。
  //       素の p-6・rounded-surface・shadow-card は残さない
  assert.deepEqual(
    surface,
    [
      'md:p-10',
      'pb-12',
      'pt-6',
      'px-5',
      'sm:px-6',
      'sm:rounded-surface',
      'sm:shadow-card',
      'xl:px-16',
    ].sort(),
  )
})

test('ArticleContent: スマホでは外側の wrapper で section の左右 16px を打ち消し、記事の面を画面の端まで広げる', () => {
  // Given: 本文カードを包む wrapper の className
  const wrapper = wrapperClassName(tsx)
  // When: 外側の余白（m*）と幅（w-*）のクラスを取り出す
  const box = classesOf(wrapper, /^(-?m[xytblrse]?-|w-)/)
  // Then: スマホは -mx-4 と auto 幅（素の w-full を付けない）で端まで広げ、
  //       sm 以上は sm:mx-0・sm:w-full でいまの幅に戻す。下の mb-10 はいまのまま
  assert.deepEqual(box, ['-mx-4', 'mb-10', 'sm:mx-0', 'sm:w-full'].sort())
})

// --- (2) 段落（p→div 置換への段落クラスの配線） ---

test('ArticleContent: 置換 div（本文段落）へ段落クラス styles.articleParagraph を配線する', () => {
  // Given/When: p→div 置換で本文段落は <div> になる
  // Then: その div に styles.articleParagraph を付与し、実レンダリング要素へスタイルを効かせる
  assert.ok(
    tsx.includes('styles.articleParagraph'),
    'styles.articleParagraph を参照して段落 div に付与する',
  )
})

test('ArticleContent.module.css: 死んだ .articleContent p を段落クラスへ一本化する', () => {
  // Given/When/Then: p→div 化で無効だった .articleContent p を撤去し、
  // 本文タイポを .articleParagraph 側へ一本化する（二重管理の解消）
  assert.ok(
    !/\.articleContent\s+p\s*\{/.test(css),
    '無効な .articleContent p セレクタを残さない',
  )
})
