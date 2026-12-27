// Issue #603: open-graph-scraper の代わりに、<head> の meta・link・title だけを読んで
// OpenGraphData の6項目を取り出す extractOpenGraph の単体テスト。
//
// 固定の HTML を渡すだけの純粋な関数なので、モックもネットワークも使わない。
// og タグあり／なし、相対 URL、文字参照、大文字の属性名、属性の順番違いに加え、
// コメント・script・style・title の中や body にある meta の字面を読まないことを確かめる。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  charsetFromContentType,
  extractOpenGraph,
  findMetaCharset,
} from './extractOpenGraph'

const REQUEST_URL = 'https://example.com/requested'

const page = (head: string, body = ''): string =>
  `<!doctype html><html><head>${head}</head><body>${body}</body></html>`

describe('extractOpenGraph: og タグがあるとき', () => {
  it('og の6項目を取り出し、requestUrl は受けた url を返す', () => {
    // Given: og:title・og:description・og:image・og:url と link rel="icon" がある
    const html = page(
      '<meta property="og:title" content="OG Title">' +
        '<meta property="og:description" content="OG Description">' +
        '<meta property="og:image" content="https://cdn.example.com/og.png">' +
        '<meta property="og:url" content="https://example.com/canonical">' +
        '<link rel="icon" href="https://cdn.example.com/icon.png">',
    )
    // When
    const result = extractOpenGraph(
      html,
      'https://example.com/page',
      REQUEST_URL,
    )
    // Then
    assert.deepStrictEqual(result, {
      ogTitle: 'OG Title',
      ogDescription: 'OG Description',
      ogImage: [{ url: 'https://cdn.example.com/og.png' }],
      ogUrl: 'https://example.com/canonical',
      requestUrl: REQUEST_URL,
      favicon: 'https://cdn.example.com/icon.png',
    })
  })

  it('大文字の属性名と順番違いでも og の値を読み、文字参照を戻す', () => {
    // Given: CONTENT が PROPERTY より先にあり、タグ名も属性名も大文字
    const html = page(
      `<META CONTENT="Tom &amp; Jerry&#39;s" PROPERTY="og:title">` +
        '<meta content="/img/x.png?w=1&amp;h=2" property="og:image">',
    )
    // When
    const result = extractOpenGraph(
      html,
      'https://example.com/a/b',
      REQUEST_URL,
    )
    // Then
    assert.equal(result.ogTitle, "Tom & Jerry's")
    assert.deepStrictEqual(result.ogImage, [
      { url: 'https://example.com/img/x.png?w=1&h=2' },
    ])
  })

  it('og:title と og:description は <title> と meta description より優先する', () => {
    // Given: <title> と meta description が og タグより文書の先にある
    const html = page(
      '<title>Plain Title</title>' +
        '<meta name="description" content="Plain Description">' +
        '<meta property="og:title" content="OG Title">' +
        '<meta property="og:description" content="OG Description">',
    )
    // When
    const result = extractOpenGraph(html, 'https://example.com/', REQUEST_URL)
    // Then
    assert.equal(result.ogTitle, 'OG Title')
    assert.equal(result.ogDescription, 'OG Description')
  })

  it('同じ og のキーが複数あるときは文書の中で最初のものを使う', () => {
    // Given
    const html = page(
      '<meta property="og:title" content="First">' +
        '<meta property="og:title" content="Second">',
    )
    // When
    const result = extractOpenGraph(html, 'https://example.com/', REQUEST_URL)
    // Then
    assert.equal(result.ogTitle, 'First')
  })

  it('content が空の og:title は読み飛ばし、<title> を使う', () => {
    // Given
    const html = page(
      '<meta property="og:title" content="">' + '<title>Fallback</title>',
    )
    // When
    const result = extractOpenGraph(html, 'https://example.com/', REQUEST_URL)
    // Then
    assert.equal(result.ogTitle, 'Fallback')
  })

  it('property がなく name で書かれた og のキーも、値の大文字小文字を問わず読む', () => {
    // Given
    const html = page('<meta name="OG:Title" content="By Name">')
    // When
    const result = extractOpenGraph(html, 'https://example.com/', REQUEST_URL)
    // Then
    assert.equal(result.ogTitle, 'By Name')
  })

  it('og:url の中の文字参照を戻す', () => {
    // Given
    const html = page(
      '<meta property="og:url" content="https://example.com/?a=1&amp;b=2">',
    )
    // When
    const result = extractOpenGraph(html, 'https://example.com/', REQUEST_URL)
    // Then
    assert.equal(result.ogUrl, 'https://example.com/?a=1&b=2')
  })
})

describe('extractOpenGraph: 相対 URL の解決', () => {
  it('相対の og:image は、受けた url ではなくページの URL で絶対にする', () => {
    // Given: リダイレクト後のページの URL と、受けた url が違う
    const html = page('<meta property="og:image" content="img/og.png">')
    // When
    const result = extractOpenGraph(
      html,
      'https://www.example.org/dir/page',
      'https://example.com/other/start',
    )
    // Then
    assert.deepStrictEqual(result.ogImage, [
      { url: 'https://www.example.org/dir/img/og.png' },
    ])
  })

  it('URL として解決できない og:image は返さない（例外にしない）', () => {
    // Given
    const html = page('<meta property="og:image" content="http://[">')
    // When
    const result = extractOpenGraph(html, 'https://example.com/', REQUEST_URL)
    // Then
    assert.equal(result.ogImage, undefined)
  })

  it('rel="icon" の相対 href をページの URL で絶対にする', () => {
    // Given
    const html = page('<link rel="icon" href="/static/icon.svg">')
    // When
    const result = extractOpenGraph(
      html,
      'https://www.example.org/a/b',
      'https://example.com/start',
    )
    // Then
    assert.equal(result.favicon, 'https://www.example.org/static/icon.svg')
  })

  it('shortcut icon の相対の href を絶対 URL にする', () => {
    // Given: 属性の順番が違い、REL の名前と値が大文字を含む
    const html = page('<link href="fav.png" REL="Shortcut Icon">')
    // When
    const result = extractOpenGraph(
      html,
      'https://example.com/dir/page',
      REQUEST_URL,
    )
    // Then
    assert.equal(result.favicon, 'https://example.com/dir/fav.png')
  })

  it('解決できない href の icon は飛ばし、次の icon を使う', () => {
    // Given
    const html = page(
      '<link rel="icon" href="http://[">' +
        '<link rel="icon" href="/second.ico">',
    )
    // When
    const result = extractOpenGraph(html, 'https://example.com/x', REQUEST_URL)
    // Then
    assert.equal(result.favicon, 'https://example.com/second.ico')
  })

  it('href がない・空の icon は飛ばし、後ろの有効な icon を使う', () => {
    // Given: 空の href はそのまま解決するとページ自身の URL になる
    const html = page(
      '<link rel="icon">' +
        '<link rel="icon" href="">' +
        '<link rel="icon" href="/a.png">',
    )
    // When
    const result = extractOpenGraph(
      html,
      'https://example.com/dir/page',
      REQUEST_URL,
    )
    // Then
    assert.equal(result.favicon, 'https://example.com/a.png')
  })

  for (const [label, link] of [
    ['href がない', '<link rel="icon">'],
    ['href が空', '<link rel="icon" href="">'],
    ['href が空白だけ', '<link rel="shortcut icon" href="  ">'],
  ]) {
    it(`${label} icon しかなければ、ページの URL ではなく /favicon.ico にする`, () => {
      // Given
      const html = page(link)
      // When
      const result = extractOpenGraph(
        html,
        'https://example.com/dir/page',
        REQUEST_URL,
      )
      // Then
      assert.equal(result.favicon, 'https://example.com/favicon.ico')
    })
  }
})

describe('extractOpenGraph: og タグがないとき', () => {
  it('title と meta description と /favicon.ico を使い、ogImage と ogUrl は返さない', () => {
    // Given
    const html = page(
      '<title> Plain &amp; Simple </title>' +
        '<meta name="description" content="desc">',
    )
    // When
    const result = extractOpenGraph(html, 'https://example.com/x', REQUEST_URL)
    // Then
    assert.equal(result.ogTitle, 'Plain & Simple')
    assert.equal(result.ogDescription, 'desc')
    assert.equal(result.favicon, 'https://example.com/favicon.ico')
    assert.equal(result.ogImage, undefined)
    assert.equal(result.ogUrl, undefined)
    assert.equal(result.requestUrl, REQUEST_URL)
  })

  it('既定の favicon はページの URL のオリジン直下の /favicon.ico にする', () => {
    // Given: ページの URL が深いパスにある
    const html = page('<title>T</title>')
    // When
    const result = extractOpenGraph(
      html,
      'https://www.example.org/a/b/c',
      'https://example.com/start',
    )
    // Then
    assert.equal(result.favicon, 'https://www.example.org/favicon.ico')
  })

  it('rel に icon のトークンを持たない link は favicon にしない', () => {
    // Given
    const html = page(
      '<link rel="apple-touch-icon" href="/t.png">' +
        '<link rel="stylesheet" href="/s.css">',
    )
    // When
    const result = extractOpenGraph(html, 'https://example.com/x', REQUEST_URL)
    // Then
    assert.equal(result.favicon, 'https://example.com/favicon.ico')
  })

  it('title も description もなければ ogTitle と ogDescription は返さない', () => {
    // Given
    const html = page('<meta charset="utf-8">')
    // When
    const result = extractOpenGraph(html, 'https://example.com/x', REQUEST_URL)
    // Then
    assert.equal(result.ogTitle, undefined)
    assert.equal(result.ogDescription, undefined)
  })
})

describe('extractOpenGraph: 文字参照', () => {
  it('文字参照は1回だけ戻し、知らない参照はそのまま残す', () => {
    // Given
    const html = page(
      '<meta property="og:description" content="a &amp;lt;b&amp;gt; &unknown;">',
    )
    // When
    const result = extractOpenGraph(html, 'https://example.com/', REQUEST_URL)
    // Then: "a <b> …" にはならない
    assert.equal(result.ogDescription, 'a &lt;b&gt; &unknown;')
  })

  it('10進と16進の数値参照、lt・gt・quot・apos・nbsp を戻す', () => {
    // Given
    const html = page(
      '<meta property="og:title" content="&#x26;&#38;&lt;&gt;&quot;&apos;&nbsp;end">',
    )
    // When
    const result = extractOpenGraph(html, 'https://example.com/', REQUEST_URL)
    // Then
    assert.equal(result.ogTitle, `&&<>"'\u00a0end`)
  })

  it('; のない & はそのまま残す', () => {
    // Given
    const html = page('<meta property="og:title" content="AT&T">')
    // When
    const result = extractOpenGraph(html, 'https://example.com/', REQUEST_URL)
    // Then
    assert.equal(result.ogTitle, 'AT&T')
  })

  it('Unicode の範囲を超える数値参照は U+FFFD にし、例外にしない', () => {
    // Given
    const html = page('<meta property="og:title" content="x&#x110000;y">')
    // When
    const result = extractOpenGraph(html, 'https://example.com/', REQUEST_URL)
    // Then
    assert.equal(result.ogTitle, 'x�y')
  })
})

describe('extractOpenGraph: 属性値の読み方', () => {
  it('属性値の中の > でタグを終えず、引用符なしの値も読む', () => {
    // Given
    const html = page(`<meta content='1 > 0 "ok"' property=og:title>`)
    // When
    const result = extractOpenGraph(html, 'https://example.com/', REQUEST_URL)
    // Then
    assert.equal(result.ogTitle, '1 > 0 "ok"')
  })
})

describe('extractOpenGraph: <head> だけを読む', () => {
  it('head の meta と title を読む', () => {
    // Given
    const html =
      '<html><head><title>T</title>' +
      '<meta property="og:url" content="https://example.com/c">' +
      '</head><body></body></html>'
    // When
    const result = extractOpenGraph(html, 'https://example.com/', REQUEST_URL)
    // Then
    assert.equal(result.ogTitle, 'T')
    assert.equal(result.ogUrl, 'https://example.com/c')
  })

  it('コメント・script・style・title の中や、body にある meta の字面は読まない', () => {
    // Given: script の文字列に </head> があり、その後ろにも本物の og:url がある
    const html =
      '<html><head>' +
      '<!-- <meta property="og:title" content="C"> -->' +
      `<script>var s='<meta property="og:title" content="S"></head>'</script>` +
      '<style>/* <link rel="icon" href="/st.ico"> */</style>' +
      '<title>x <meta property="og:description" content="T"></title>' +
      '<meta property="og:url" content="https://example.com/real">' +
      '</head><body><meta property="og:image" content="/b.png"></body></html>'
    // When
    const result = extractOpenGraph(html, 'https://example.com/x', REQUEST_URL)
    // Then
    assert.equal(
      result.ogTitle,
      'x <meta property="og:description" content="T">',
    )
    assert.equal(result.ogUrl, 'https://example.com/real')
    assert.equal(result.ogDescription, undefined)
    assert.equal(result.ogImage, undefined)
    assert.equal(result.favicon, 'https://example.com/favicon.ico')
  })

  it('</head> がなくても <body> から後ろの meta は読まない', () => {
    // Given
    const html =
      '<html><head><meta property="og:title" content="Head">' +
      '<body><meta property="og:description" content="Body">'
    // When
    const result = extractOpenGraph(html, 'https://example.com/', REQUEST_URL)
    // Then
    assert.equal(result.ogTitle, 'Head')
    assert.equal(result.ogDescription, undefined)
  })

  it('閉じていないコメントの後ろは読まない', () => {
    // Given: --> で閉じていない
    const html =
      '<html><head><meta property="og:title" content="A">' +
      '<!-- <meta property="og:description" content="D">'
    // When
    const result = extractOpenGraph(html, 'https://example.com/', REQUEST_URL)
    // Then
    assert.equal(result.ogTitle, 'A')
    assert.equal(result.ogDescription, undefined)
  })
})

describe('findMetaCharset: <meta http-equiv="Content-Type"> の charset', () => {
  for (const [label, content] of [
    ['二重引用符', 'text/html; charset="Shift_JIS"'],
    ['一重引用符', "text/html; charset='Shift_JIS'"],
    ['引用符なし', 'text/html; charset=Shift_JIS'],
  ]) {
    it(`${label}で書かれた charset を、引用符を含めずに返す`, () => {
      // Given
      const quote = content.includes('"') ? "'" : '"'
      const html = page(
        `<meta http-equiv="Content-Type" content=${quote}${content}${quote}>`,
      )
      // When
      const charset = findMetaCharset(html)
      // Then
      assert.equal(charset, 'Shift_JIS')
    })
  }
})

describe('charsetFromContentType: content-type の charset', () => {
  const cases: [string | null, string | undefined][] = [
    [null, undefined],
    ['', undefined],
    ['text/html', undefined],
    ['text/html; charset=', undefined],
    ['text/html; charset=UTF-8', 'UTF-8'],
    ['text/html;charset=Shift_JIS', 'Shift_JIS'],
    ['text/html; CHARSET=euc-jp', 'euc-jp'],
    ['text/html; charset="Shift_JIS"', 'Shift_JIS'],
    ["text/html; charset='utf-8'", 'utf-8'],
    ['text/html; charset=utf-8; foo=bar', 'utf-8'],
  ]
  for (const [contentType, expected] of cases) {
    it(`${JSON.stringify(contentType)} から ${String(expected)} を返す`, () => {
      // Given: contentType
      // When
      const charset = charsetFromContentType(contentType)
      // Then
      assert.equal(charset, expected)
    })
  }
})
