// Issue #336 / #603 / #623: api/og-fetch/route.tsx の入力検査・レート制限・取得・応答を固定する単体テスト。
//
// route は url クエリで受けた外部 URL を assertPublicUrl で検査し、undici の fetch に
// createSafeDispatcher() と 5 秒のタイムアウトを渡して HTML を取り、extractOpenGraph で
// OpenGraphData の6項目を取り出して返す（#603 で open-graph-scraper を外した）。
// SSRF の検査を外す変更、dispatcher を渡さなくなる変更、上限や content-type の検査を緩める変更が
// 入ったら `npm test` が落ちるように、各分岐の status・応答・呼び出しを固定する。
// tanka-likes/route.test.mjs と同じく route.tsx を typescript で JS へ変換し、
// undici・next/server・@/app/api/utils/validatePublicUrl をモックへ張り替えて読み込む。
// extractOpenGraph は外部に依存しないので、本物を JS へ変換して通す
// （node:test + typescript のみ。新しいパッケージ無し、外部へつながない）。
// 応答は Node 組み込みの Response と ReadableStream で作る。
// Issue #623: 検査を通ったあと fetch の前に IP ごとのレート制限をかけるので、
// ../utils/rateLimit と ../utils/clientIp もモックへ張り替え、許可・拒否の分岐を固定する。
//
// 実行: `node --import tsx --test src/app/api/og-fetch/route.test.mjs`

import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROUTE_SRC = path.join(__dirname, 'route.tsx')
const EXTRACT_SRC = path.join(__dirname, 'extractOpenGraph.ts')
const ROUTE_BUILD = path.join(__dirname, '.route.test-build.mjs')
const EXTRACT_BUILD = path.join(__dirname, '.extractOpenGraph.test-build.mjs')
const NEXT_MOCK = path.join(__dirname, '.next-server.test-mock.mjs')
const UNDICI_MOCK = path.join(__dirname, '.undici.test-mock.mjs')
const VALIDATE_MOCK = path.join(__dirname, '.validatePublicUrl.test-mock.mjs')
const CLIENTIP_MOCK = path.join(__dirname, '.clientIp.test-mock.mjs')
const RATELIMIT_MOCK = path.join(__dirname, '.rateLimit.test-mock.mjs')

// リクエストの x-forwarded-for に入れるクライアント IP
const CLIENT_IP = '203.0.113.7'

const FAILED_BODY = { error: 'Failed to fetch Open Graph data' }

// Issue の「先頭 1MB まで」
const LIMIT_BYTES = 1024 * 1024

// route の `instanceof UnsafeUrlError` はモック内のクラスと照合するので、
// UnsafeUrlError はモックの中で作って投げる（テスト側のクラスでは 400 にならない）。
// dispatcher は close() の呼び出しを記録する（本物の undici Agent も close() を持つ）。
const VALIDATE_MOCK_CODE = `
export class UnsafeUrlError extends Error {
  constructor(message) {
    super(message)
    this.name = 'UnsafeUrlError'
  }
}
export async function assertPublicUrl(url) {
  const fx = globalThis.__OG_FETCH_TEST_FIXTURE__
  fx.calls.push({ fn: 'assertPublicUrl', args: [url] })
  if (fx.assertError instanceof Error) throw fx.assertError
  if (fx.assertError) throw new UnsafeUrlError(fx.assertError.unsafe)
  return new URL(url)
}
export function createSafeDispatcher() {
  const fx = globalThis.__OG_FETCH_TEST_FIXTURE__
  fx.calls.push({ fn: 'createSafeDispatcher', args: [] })
  return fx.dispatcher
}
`

// 本物の undici の fetch と同じく、(url, options) を受けて Promise<Response> を返す。
// 応答の url には、本物と同じく読んだページの URL（リダイレクトが無いので受けた url）が入る。
const UNDICI_MOCK_CODE = `
export async function fetch(url, options) {
  const fx = globalThis.__OG_FETCH_TEST_FIXTURE__
  fx.calls.push({ fn: 'fetch', args: [url, options] })
  if (fx.fetchThrows) throw fx.fetchThrows
  return fx.respond(url)
}
`

// 本物の getClientIP と同じく、受けたリクエストのヘッダーから IP を決める
// （route が GET に渡されたリクエストから IP を取ることを、checkRateLimit の引数で確かめる）。
const CLIENTIP_MOCK_CODE = `
export function getClientIP(request) {
  const fx = globalThis.__OG_FETCH_TEST_FIXTURE__
  fx.calls.push({ fn: 'getClientIP', args: [] })
  return request.headers.get('x-forwarded-for')
}
`

// 本物の checkRateLimit と同じく (ip, endpoint) を受け、許可なら true・拒否なら false を返す。
// 呼び出しの順を見るため、ほかのモックと同じ calls に積む。
const RATELIMIT_MOCK_CODE = `
export async function checkRateLimit(ip, endpoint) {
  const fx = globalThis.__OG_FETCH_TEST_FIXTURE__
  fx.calls.push({ fn: 'checkRateLimit', args: [ip, endpoint] })
  return fx.allow
}
`

// route は NextResponse.json(body, init) だけを実行時に使う（NextRequest は型注釈のみ）。
// 本物の NextResponse.json は body を JSON にするので、undefined の項目が消えるよう往復させる。
const NEXT_MOCK_CODE = `
export class NextRequest {}
export const NextResponse = {
  json(body, init) {
    return {
      status: (init && init.status) || 200,
      async json() { return JSON.parse(JSON.stringify(body)) },
    }
  },
}
`

const transpile = (srcPath) =>
  ts.transpileModule(fs.readFileSync(srcPath, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText

const toRel = (target) =>
  './' + path.relative(__dirname, target).split(path.sep).join('/')

// コメントの中の語を置き換えないよう、import の指定子（引用符で囲んだもの）だけを張り替える。
const replaceSpecifier = (code, specifier, target) =>
  code
    .replaceAll(`'${specifier}'`, `'${toRel(target)}'`)
    .replaceAll(`"${specifier}"`, `'${toRel(target)}'`)

const loadModule = async () => {
  fs.writeFileSync(VALIDATE_MOCK, VALIDATE_MOCK_CODE)
  fs.writeFileSync(UNDICI_MOCK, UNDICI_MOCK_CODE)
  fs.writeFileSync(NEXT_MOCK, NEXT_MOCK_CODE)
  fs.writeFileSync(CLIENTIP_MOCK, CLIENTIP_MOCK_CODE)
  fs.writeFileSync(RATELIMIT_MOCK, RATELIMIT_MOCK_CODE)
  fs.writeFileSync(EXTRACT_BUILD, transpile(EXTRACT_SRC))

  let code = transpile(ROUTE_SRC)
  code = replaceSpecifier(
    code,
    '@/app/api/utils/validatePublicUrl',
    VALIDATE_MOCK,
  )
  code = replaceSpecifier(code, 'next/server', NEXT_MOCK)
  code = replaceSpecifier(code, 'undici', UNDICI_MOCK)
  code = replaceSpecifier(code, '../utils/clientIp', CLIENTIP_MOCK)
  code = replaceSpecifier(code, '../utils/rateLimit', RATELIMIT_MOCK)
  code = replaceSpecifier(code, './extractOpenGraph', EXTRACT_BUILD)
  fs.writeFileSync(ROUTE_BUILD, code)

  return import(`${ROUTE_BUILD}?t=${process.pid}`)
}

// 本文を chunk ごとに渡すストリーム。highWaterMark を 0 にして、
// 読まれたときだけ pull が呼ばれるようにする（読まれた量と cancel を記録する）。
const recordedStream = (bytes, chunkSize = 64 * 1024) => {
  const stats = { pulledBytes: 0, pulls: 0, cancelled: false }
  let offset = 0
  const stream = new ReadableStream(
    {
      pull(controller) {
        stats.pulls += 1
        if (offset >= bytes.length) {
          controller.close()
          return
        }
        const chunk = bytes.subarray(offset, offset + chunkSize)
        offset += chunk.length
        stats.pulledBytes += chunk.length
        controller.enqueue(chunk)
      },
      cancel() {
        stats.cancelled = true
      },
    },
    { highWaterMark: 0 },
  )
  return { stream, stats }
}

const encode = (text) => new TextEncoder().encode(text)

// 指定した status・headers・本文で、呼ばれるたびに新しい Response を作る。
// new Response() の url は空なので、本物の fetch の応答と同じく取得した URL を入れる。
const htmlResponder = (
  bytes,
  {
    status = 200,
    headers = { 'content-type': 'text/html; charset=utf-8' },
    redirectedTo = undefined,
  } = {},
) => {
  const record = { stats: undefined }
  const respond = (url) => {
    const { stream, stats } = recordedStream(bytes)
    record.stats = stats
    const response = new Response(stream, { status, headers })
    Object.defineProperty(response, 'url', { value: redirectedTo ?? url })
    return response
  }
  return { respond, record }
}

const OG_HTML =
  '<!doctype html><html><head>' +
  '<title>Fallback Title</title>' +
  '<meta property="og:title" content="Example Title">' +
  '<meta property="og:description" content="Example description">' +
  '<meta property="og:image" content="/og.png">' +
  '<meta property="og:url" content="https://example.com/canonical">' +
  '<link rel="icon" href="/icon.png">' +
  '</head><body></body></html>'

// 1 バイト文字だけで指定の長さちょうどの HTML を作る（og:title を head に置く）。
const htmlOfLength = (length) => {
  const head =
    '<html><head><meta property="og:title" content="Big"></head><body>'
  const tail = '</body></html>'
  return encode(head + 'a'.repeat(length - head.length - tail.length) + tail)
}

const setFixture = (overrides) => {
  const closeCalls = []
  globalThis.__OG_FETCH_TEST_FIXTURE__ = {
    assertError: undefined,
    // checkRateLimit の戻り値。既定は許可で、拒否は各テストで上書きする。
    allow: true,
    // createSafeDispatcher() の戻り値。fetch へ同じ参照が渡るかを確かめる。
    dispatcher: {
      name: 'safe-dispatcher',
      async close() {
        closeCalls.push(true)
      },
    },
    closeCalls,
    fetchThrows: undefined,
    respond: htmlResponder(encode(OG_HTML)).respond,
    calls: [],
    ...overrides,
  }
  return globalThis.__OG_FETCH_TEST_FIXTURE__
}

const callsOf = (fixture, fn) => fixture.calls.filter((c) => c.fn === fn)

// `?` と `&` を含めて、route がデコード後の値で検査と取得をするかを確かめる。
const TARGET_URL = 'https://example.com/page?a=1&b=2'
const URL_QUERY = `?url=${encodeURIComponent(TARGET_URL)}`

describe('api/og-fetch/route.tsx（Issue #336 / #603 / #623: 入力検査・レート制限・取得・応答の固定）', () => {
  let GET

  before(async () => {
    const mod = await loadModule()
    GET = mod.GET
  })

  after(() => {
    delete globalThis.__OG_FETCH_TEST_FIXTURE__
    for (const f of [
      ROUTE_BUILD,
      EXTRACT_BUILD,
      NEXT_MOCK,
      UNDICI_MOCK,
      VALIDATE_MOCK,
      CLIENTIP_MOCK,
      RATELIMIT_MOCK,
    ]) {
      if (fs.existsSync(f)) fs.rmSync(f)
    }
  })

  // url は本来の位置（クエリパラメータ）から渡す。
  const callGet = async (query, overrides = {}) => {
    const fixture = setFixture(overrides)
    const request = {
      url: `http://localhost/api/og-fetch${query}`,
      headers: new Headers({ 'x-forwarded-for': CLIENT_IP }),
    }
    const response = await GET(request)
    return { status: response.status, body: await response.json(), fixture }
  }

  it('GET が関数としてエクスポートされている', () => {
    assert.equal(typeof GET, 'function')
  })

  describe('宛先の検査', () => {
    it('url が無いときは 400 を返し、検査も取得もレート制限の判定もしない', async () => {
      // Given: クエリに url が無い
      // When: GET を呼ぶ
      // Then: status 400・{ error: 'Invalid URL' }・assertPublicUrl・checkRateLimit・fetch は呼ばれない
      const { status, body, fixture } = await callGet('')
      assert.equal(status, 400)
      assert.deepEqual(body, { error: 'Invalid URL' })
      assert.equal(callsOf(fixture, 'assertPublicUrl').length, 0)
      assert.equal(callsOf(fixture, 'checkRateLimit').length, 0)
      assert.equal(callsOf(fixture, 'fetch').length, 0)
    })

    it('assertPublicUrl が UnsafeUrlError を投げたら 400 とそのメッセージを返し、レート制限の判定も fetch もしない', async () => {
      // Given: assertPublicUrl が UnsafeUrlError('URL resolves to a private address') を投げる
      // When: url 付きで GET を呼ぶ
      // Then: status 400・{ error: そのメッセージ }・checkRateLimit と fetch は呼ばれない
      const message = 'URL resolves to a private address'
      const { status, body, fixture } = await callGet(URL_QUERY, {
        assertError: { unsafe: message },
      })
      assert.equal(status, 400)
      assert.deepEqual(body, { error: message })
      assert.equal(callsOf(fixture, 'checkRateLimit').length, 0)
      assert.equal(callsOf(fixture, 'fetch').length, 0)
    })

    it('assertPublicUrl がほかの例外を投げたら 500 を返し、レート制限の判定も fetch もしない', async () => {
      // Given: assertPublicUrl が UnsafeUrlError 以外の Error を投げる
      // When: url 付きで GET を呼ぶ
      // Then: status 500・{ error: 'Failed to fetch Open Graph data' }・検査を飛ばして
      //       checkRateLimit や fetch へ進まない
      const { status, body, fixture } = await callGet(URL_QUERY, {
        assertError: new Error('boom'),
      })
      assert.equal(status, 500)
      assert.deepEqual(body, FAILED_BODY)
      assert.equal(callsOf(fixture, 'checkRateLimit').length, 0)
      assert.equal(callsOf(fixture, 'fetch').length, 0)
    })

    it('fetch より先に、受けた url で assertPublicUrl を呼ぶ', async () => {
      // Given: 検査は通る
      // When: url 付きで GET を呼ぶ
      // Then: assertPublicUrl はデコード後の url で 1 回呼ばれ、その位置は fetch より前
      const { fixture } = await callGet(URL_QUERY)
      const assertCalls = callsOf(fixture, 'assertPublicUrl')
      assert.equal(assertCalls.length, 1)
      assert.deepEqual(assertCalls[0].args, [TARGET_URL])
      const order = fixture.calls.map((c) => c.fn)
      const assertIndex = order.indexOf('assertPublicUrl')
      const fetchIndex = order.indexOf('fetch')
      assert.ok(fetchIndex !== -1, 'fetch が呼ばれていない')
      assert.ok(
        assertIndex < fetchIndex,
        `assertPublicUrl が fetch より後に呼ばれた: ${order.join(' → ')}`,
      )
    })
  })

  describe('IP ごとのレート制限（Issue #623）', () => {
    it('checkRateLimit が拒否したら 429 と { error } を返し、undici の fetch を呼ばない', async () => {
      // Given: 検査は通るが、checkRateLimit が false（上限に達した）を返す
      // When: url 付きで GET を呼ぶ
      // Then: status 429・本文は error だけ（空でない文字列）・fetch は呼ばれない・
      //       checkRateLimit はリクエストの IP と endpoint ogFetch で 1 回呼ばれる
      const { status, body, fixture } = await callGet(URL_QUERY, {
        allow: false,
      })
      assert.equal(status, 429)
      assert.deepEqual(Object.keys(body), ['error'])
      assert.equal(typeof body.error, 'string')
      assert.ok(body.error.length > 0)
      assert.equal(callsOf(fixture, 'fetch').length, 0)
      assert.deepEqual(
        callsOf(fixture, 'checkRateLimit').map((c) => c.args),
        [[CLIENT_IP, 'ogFetch']],
      )
    })

    it('checkRateLimit が許可したら、今までどおり 200 と OpenGraphData の6項目を返す', async () => {
      // Given: 検査は通り、checkRateLimit が true を返す
      // When: url 付きで GET を呼ぶ
      // Then: status 200・6項目は許可前と同じ・checkRateLimit はリクエストの IP と
      //       endpoint ogFetch で 1 回・fetch は 1 回
      const { status, body, fixture } = await callGet(URL_QUERY, {
        allow: true,
      })
      assert.equal(status, 200)
      assert.deepStrictEqual(body, {
        ogTitle: 'Example Title',
        ogDescription: 'Example description',
        ogImage: [{ url: 'https://example.com/og.png' }],
        ogUrl: 'https://example.com/canonical',
        requestUrl: TARGET_URL,
        favicon: 'https://example.com/icon.png',
      })
      assert.deepEqual(
        callsOf(fixture, 'checkRateLimit').map((c) => c.args),
        [[CLIENT_IP, 'ogFetch']],
      )
      assert.equal(callsOf(fixture, 'fetch').length, 1)
    })

    it('レート制限の判定は assertPublicUrl のあと、fetch の前に行う', async () => {
      // Given: 検査は通り、checkRateLimit は許可する
      // When: url 付きで GET を呼ぶ
      // Then: 呼び出しの順は assertPublicUrl → checkRateLimit → fetch
      const { fixture } = await callGet(URL_QUERY)
      const order = fixture.calls.map((c) => c.fn)
      const assertIndex = order.indexOf('assertPublicUrl')
      const limitIndex = order.indexOf('checkRateLimit')
      const fetchIndex = order.indexOf('fetch')
      assert.ok(limitIndex !== -1, 'checkRateLimit が呼ばれていない')
      assert.ok(fetchIndex !== -1, 'fetch が呼ばれていない')
      assert.ok(
        assertIndex < limitIndex && limitIndex < fetchIndex,
        `呼び出しの順が assertPublicUrl → checkRateLimit → fetch でない: ${order.join(' → ')}`,
      )
    })
  })

  describe('取得の引数', () => {
    it('fetch へ受けた url と、createSafeDispatcher() の戻り値そのものを dispatcher として渡す', async () => {
      // Given: 検査は通る
      // When: url 付きで GET を呼ぶ
      // Then: fetch は 1 回だけ呼ばれ、第 1 引数はデコード後の url、
      //       options.dispatcher は createSafeDispatcher() が 1 回だけ返した値と同じ参照
      const { fixture } = await callGet(URL_QUERY)
      const fetchCalls = callsOf(fixture, 'fetch')
      assert.equal(fetchCalls.length, 1)
      const [url, options] = fetchCalls[0].args
      assert.equal(url, TARGET_URL)
      assert.equal(options.dispatcher, fixture.dispatcher)
      assert.equal(callsOf(fixture, 'createSafeDispatcher').length, 1)
    })

    it('fetch へ 5 秒（5000ms）のタイムアウトの signal を渡す', async (t) => {
      // Given: AbortSignal.timeout の呼び出しを記録する（本物の signal を返す）
      const timeout = t.mock.method(AbortSignal, 'timeout')
      // When: url 付きで GET を呼ぶ
      const { fixture } = await callGet(URL_QUERY)
      // Then: AbortSignal.timeout(5000) が作った signal が、そのまま fetch の options.signal に渡る
      const fetchCalls = callsOf(fixture, 'fetch')
      assert.equal(fetchCalls.length, 1)
      const [, options] = fetchCalls[0].args
      const fiveSecondCalls = timeout.mock.calls.filter(
        (c) => c.arguments[0] === 5000,
      )
      assert.equal(fiveSecondCalls.length, 1)
      assert.equal(options.signal, fiveSecondCalls[0].result)
    })
  })

  describe('成功の応答', () => {
    it('200 と OpenGraphData の6項目だけを返す（相対 URL は絶対にする）', async () => {
      // Given: og タグと link rel="icon" を持つ HTML を text/html で返す
      // When: url 付きで GET を呼ぶ
      // Then: status 200・応答は6項目だけで、ogImage は [{ url }]、favicon は絶対 URL
      const { status, body } = await callGet(URL_QUERY)
      assert.equal(status, 200)
      assert.deepStrictEqual(body, {
        ogTitle: 'Example Title',
        ogDescription: 'Example description',
        ogImage: [{ url: 'https://example.com/og.png' }],
        ogUrl: 'https://example.com/canonical',
        requestUrl: TARGET_URL,
        favicon: 'https://example.com/icon.png',
      })
    })

    it('リダイレクトされたら、相対 URL は読んだページの URL で絶対にし、requestUrl は受けた url のままにする', async () => {
      // Given: 応答の url（読んだページ）が受けた url と別のオリジン
      const { respond } = htmlResponder(encode(OG_HTML), {
        redirectedTo: 'https://www.example.org/moved/page',
      })
      // When
      const { status, body } = await callGet(URL_QUERY, { respond })
      // Then
      assert.equal(status, 200)
      assert.deepStrictEqual(body.ogImage, [
        { url: 'https://www.example.org/og.png' },
      ])
      assert.equal(body.favicon, 'https://www.example.org/icon.png')
      assert.equal(body.requestUrl, TARGET_URL)
    })

    it('content-type の大文字と charset 付きの text/html も読む', async () => {
      // Given: content-type が 'Text/HTML; charset=UTF-8'
      const { respond } = htmlResponder(encode(OG_HTML), {
        headers: { 'content-type': 'Text/HTML; charset=UTF-8' },
      })
      // When
      const { status, body } = await callGet(URL_QUERY, { respond })
      // Then
      assert.equal(status, 200)
      assert.equal(body.ogTitle, 'Example Title')
    })

    it('content-type の charset に従って本文を文字にする（Shift_JIS）', async () => {
      // Given: og:title が Shift_JIS の「日本」（0x93 0xFA 0x96 0x7B）
      const bytes = new Uint8Array([
        ...encode('<html><head><meta property="og:title" content="'),
        0x93,
        0xfa,
        0x96,
        0x7b,
        ...encode('"></head></html>'),
      ])
      const { respond } = htmlResponder(bytes, {
        headers: { 'content-type': 'text/html; charset=Shift_JIS' },
      })
      // When
      const { status, body } = await callGet(URL_QUERY, { respond })
      // Then
      assert.equal(status, 200)
      assert.equal(body.ogTitle, '日本')
    })

    it('content-type に charset がなければ <meta charset> に従って本文を文字にする', async () => {
      // Given: content-type は text/html だけで、head に <meta charset="shift_jis"> がある
      const bytes = new Uint8Array([
        ...encode('<html><head><meta charset="shift_jis"><title>'),
        0x93,
        0xfa,
        0x96,
        0x7b,
        ...encode('</title></head></html>'),
      ])
      const { respond } = htmlResponder(bytes, {
        headers: { 'content-type': 'text/html' },
      })
      // When
      const { status, body } = await callGet(URL_QUERY, { respond })
      // Then
      assert.equal(status, 200)
      assert.equal(body.ogTitle, '日本')
    })

    it('content-type に charset がなければ、http-equiv の引用符付き charset に従って本文を文字にする', async () => {
      // Given: content-type は text/html だけで、head の http-equiv が charset="Shift_JIS" と引用符付きで書く
      const bytes = new Uint8Array([
        ...encode(
          `<html><head><meta http-equiv="Content-Type" content='text/html; charset="Shift_JIS"'><title>`,
        ),
        0x93,
        0xfa,
        0x96,
        0x7b,
        ...encode('</title></head></html>'),
      ])
      const { respond } = htmlResponder(bytes, {
        headers: { 'content-type': 'text/html' },
      })
      // When
      const { status, body } = await callGet(URL_QUERY, { respond })
      // Then
      assert.equal(status, 200)
      assert.equal(body.ogTitle, '日本')
    })

    it('content-type の charset を TextDecoder が知らなければ、本文を utf-8 で文字にする', async () => {
      // Given: og:title が utf-8 の「日本」で、content-type の charset は x-unknown
      const bytes = encode(
        '<html><head><meta property="og:title" content="日本"></head></html>',
      )
      const { respond } = htmlResponder(bytes, {
        headers: { 'content-type': 'text/html; charset=x-unknown' },
      })
      // When
      const { status, body } = await callGet(URL_QUERY, { respond })
      // Then
      assert.equal(status, 200)
      assert.equal(body.ogTitle, '日本')
    })
  })

  describe('取得の失敗', () => {
    for (const upstreamStatus of [404, 500]) {
      it(`上流が ${upstreamStatus} を返したら 500 を返す（ページを解析しない）`, async () => {
        // Given: og タグを持つ HTML だが、status が失敗
        const { respond } = htmlResponder(encode(OG_HTML), {
          status: upstreamStatus,
        })
        // When
        const { status, body } = await callGet(URL_QUERY, { respond })
        // Then
        assert.equal(status, 500)
        assert.deepEqual(body, FAILED_BODY)
      })
    }

    it('fetch が例外を投げたら 500 を返す', async () => {
      // Given: 検査は通り、fetch が例外を投げる（接続の失敗やタイムアウト）
      // When: url 付きで GET を呼ぶ
      // Then: status 500・{ error: 'Failed to fetch Open Graph data' }
      const { status, body } = await callGet(URL_QUERY, {
        fetchThrows: new Error('network'),
      })
      assert.equal(status, 500)
      assert.deepEqual(body, FAILED_BODY)
    })
  })

  describe('content-type が text/html でない応答', () => {
    const cases = [
      ['application/json', { 'content-type': 'application/json' }],
      ['text/plain', { 'content-type': 'text/plain; charset=utf-8' }],
      ['content-type なし', {}],
    ]
    for (const [label, headers] of cases) {
      it(`${label} なら本文を読まずに 500 を返す`, async () => {
        // Given: og タグを持つ HTML だが、content-type が text/html でない
        const responder = htmlResponder(encode(OG_HTML), { headers })
        // When
        const { status, body } = await callGet(URL_QUERY, {
          respond: responder.respond,
        })
        // Then: 例外にせず失敗の応答を返し、本文のストリームからは 1 度も読まれない
        assert.equal(status, 500)
        assert.deepEqual(body, FAILED_BODY)
        assert.equal(responder.record.stats.pulls, 0)
      })
    }
  })

  describe('HTML の大きさの上限（1MB）', () => {
    it('ちょうど 1MB の HTML は読んで 200 を返す', async () => {
      // Given: content-length も本文も 1048576 バイト
      const bytes = htmlOfLength(LIMIT_BYTES)
      const { respond } = htmlResponder(bytes, {
        headers: {
          'content-type': 'text/html',
          'content-length': String(LIMIT_BYTES),
        },
      })
      // When
      const { status, body } = await callGet(URL_QUERY, { respond })
      // Then
      assert.equal(status, 200)
      assert.equal(body.ogTitle, 'Big')
    })

    it('content-length がなく、本文が 1MB を 1 バイト超えたら 500 を返す', async () => {
      // Given: head は先頭にあり、og:title は読める位置にある
      const { respond } = htmlResponder(htmlOfLength(LIMIT_BYTES + 1), {
        headers: { 'content-type': 'text/html' },
      })
      // When
      const { status, body } = await callGet(URL_QUERY, { respond })
      // Then: 切り詰めて解析せず、例外にせず失敗の応答を返す
      assert.equal(status, 500)
      assert.deepEqual(body, FAILED_BODY)
    })

    it('content-length が 1MB を超えると告げる応答は 500 を返し、1MB を超えて読まない', async () => {
      // Given: content-length も本文も 1048577 バイト
      const responder = htmlResponder(htmlOfLength(LIMIT_BYTES + 1), {
        headers: {
          'content-type': 'text/html',
          'content-length': String(LIMIT_BYTES + 1),
        },
      })
      // When
      const { status, body } = await callGet(URL_QUERY, {
        respond: responder.respond,
      })
      // Then
      assert.equal(status, 500)
      assert.deepEqual(body, FAILED_BODY)
      assert.ok(
        responder.record.stats.pulledBytes <= LIMIT_BYTES,
        `上限を超えて読んだ: ${responder.record.stats.pulledBytes} バイト`,
      )
    })

    it('上限を超える本文は途中で読むのをやめ、ストリームを cancel する', async () => {
      // Given: content-length のない 4MB の本文を 64KB ずつ渡す
      const chunkSize = 64 * 1024
      const responder = htmlResponder(htmlOfLength(LIMIT_BYTES * 4), {
        headers: { 'content-type': 'text/html' },
      })
      // When
      const { status, body } = await callGet(URL_QUERY, {
        respond: responder.respond,
      })
      // Then: 読んだ量は上限＋1 chunk 以下で、残りは cancel される
      assert.equal(status, 500)
      assert.deepEqual(body, FAILED_BODY)
      const { stats } = responder.record
      assert.ok(
        stats.pulledBytes <= LIMIT_BYTES + chunkSize,
        `上限を超えて読み続けた: ${stats.pulledBytes} バイト`,
      )
      assert.equal(stats.cancelled, true)
    })
  })

  describe('dispatcher の後片付け', () => {
    it('成功したら createSafeDispatcher() の dispatcher を 1 回 close する', async () => {
      // Given/When
      const { status, fixture } = await callGet(URL_QUERY)
      // Then
      assert.equal(status, 200)
      assert.equal(fixture.closeCalls.length, 1)
    })

    it('失敗の応答を返すときも dispatcher を 1 回 close する', async () => {
      // Given: text/html でない応答と、fetch の例外
      const notHtml = await callGet(URL_QUERY, {
        respond: htmlResponder(encode('{}'), {
          headers: { 'content-type': 'application/json' },
        }).respond,
      })
      const thrown = await callGet(URL_QUERY, {
        fetchThrows: new Error('network'),
      })
      // Then
      assert.equal(notHtml.status, 500)
      assert.equal(notHtml.fixture.closeCalls.length, 1)
      assert.equal(thrown.status, 500)
      assert.equal(thrown.fixture.closeCalls.length, 1)
    })
  })
})
