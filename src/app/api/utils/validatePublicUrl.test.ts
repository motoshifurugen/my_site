import assert from 'node:assert/strict'
import dns from 'node:dns'
import http from 'node:http'
import { test, type TestContext } from 'node:test'
import { fetch } from 'undici'
import {
  assertPublicUrl,
  createSafeDispatcher,
  isPrivateIp,
  safeLookup,
  UnsafeUrlError,
} from './validatePublicUrl'

type LookupAllCallback = (
  err: NodeJS.ErrnoException | null,
  addresses: dns.LookupAddress[],
) => void

interface SafeLookupResult {
  err: NodeJS.ErrnoException | null
  address: string | dns.LookupAddress[]
  family?: number
}

function mockDnsLookup(
  t: TestContext,
  respond: (callback: LookupAllCallback) => void,
) {
  return t.mock.method(
    dns,
    'lookup',
    (
      _hostname: string,
      _options: dns.LookupAllOptions,
      callback: LookupAllCallback,
    ) => respond(callback),
  )
}

function runSafeLookup(
  hostname: string,
  options: dns.LookupOneOptions | dns.LookupAllOptions,
): Promise<SafeLookupResult> {
  return new Promise((resolve) => {
    safeLookup(hostname, options, (err, address, family) =>
      resolve({ err, address, family }),
    )
  })
}

test('isPrivateIp: プライベート/予約 IPv4 をブロック', () => {
  for (const ip of [
    '127.0.0.1',
    '10.0.0.5',
    '169.254.169.254', // クラウドメタデータ
    '172.16.0.1',
    '192.168.1.1',
    '100.64.0.1', // CGNAT
    '0.0.0.0',
  ]) {
    assert.equal(isPrivateIp(ip), true, `${ip} は private 判定されるべき`)
  }
})

test('isPrivateIp: パブリック IPv4 は許可', () => {
  for (const ip of ['8.8.8.8', '1.1.1.1', '93.184.216.34']) {
    assert.equal(isPrivateIp(ip), false, `${ip} は public 判定されるべき`)
  }
})

test('isPrivateIp: IPv6 のループバック/ULA/リンクローカル/マルチキャスト/サイトローカルをブロック', () => {
  for (const ip of [
    '::1',
    'fc00::1',
    'fd12::1',
    'fe80::1',
    'ff02::1', // マルチキャスト
    'fec0::1', // 廃止サイトローカル
    '::ffff:127.0.0.1', // IPv4-mapped
  ]) {
    assert.equal(isPrivateIp(ip), true, `${ip} は private 判定されるべき`)
  }
})

test('isPrivateIp: IPv4-mapped は表記によらず埋め込みのプライベート IPv4 をブロック', () => {
  for (const ip of [
    '::ffff:7f00:1', // 127.0.0.1
    '::FFFF:7F00:1',
    '0:0:0:0:0:ffff:7f00:1',
    '0000:0000:0000:0000:0000:ffff:7f00:0001',
    '0:0:0:0:0:ffff:127.0.0.1',
    '::ffff:a00:5', // 10.0.0.5
    '::ffff:c0a8:101', // 192.168.1.1
    '::ffff:a9fe:a9fe', // 169.254.169.254
    '::ffff:ac10:0', // 172.16.0.0（172.16.0.0/12 の下端）
    '::ffff:ac1f:ffff', // 172.31.255.255（172.16.0.0/12 の上端）
    '::ffff:c000:ff', // 192.0.0.255（192.0.0.0/24 の上端）
  ]) {
    assert.equal(isPrivateIp(ip), true, `${ip} は private 判定されるべき`)
  }
})

test('isPrivateIp: 未指定とループバックの IPv6 は表記によらずブロック', () => {
  for (const ip of [
    '::',
    '0:0:0:0:0:0:0:0',
    '::0',
    '0:0:0:0:0:0:0:1',
    '0000:0000:0000:0000:0000:0000:0000:0001',
    '::0001',
  ]) {
    assert.equal(isPrivateIp(ip), true, `${ip} は private 判定されるべき`)
  }
})

test('isPrivateIp: IPv4-mapped のパブリック IPv4 は表記によらず許可', () => {
  for (const ip of [
    '::ffff:8.8.8.8',
    '::ffff:808:808', // 8.8.8.8
    '0:0:0:0:0:ffff:808:808',
    '::ffff:ac0f:ffff', // 172.15.255.255（172.16.0.0/12 の直前）
    '::ffff:ac20:0', // 172.32.0.0（172.16.0.0/12 の直後）
    '::ffff:c000:100', // 192.0.1.0（192.0.0.0/24 の直後）
  ]) {
    assert.equal(isPrivateIp(ip), false, `${ip} は public 判定されるべき`)
  }
})

test('isPrivateIp: パブリック IPv6 は許可', () => {
  for (const ip of [
    '2606:4700:4700::1111',
    '2606:4700:4700:0:0:0:0:1111',
    '2606:4700:4700::1111%eth0',
    '2606::ffff:7f00:1', // 下位が IPv4-mapped と同じでも ::ffff:0:0/96 の外
  ]) {
    assert.equal(isPrivateIp(ip), false, `${ip} は public 判定されるべき`)
  }
})

test('isPrivateIp: ブロック対象の IPv6 範囲は両端までブロック', () => {
  for (const ip of [
    'fc00::', // fc00::/7
    'fdff:ffff:ffff:ffff:ffff:ffff:ffff:ffff',
    'FDFF::1',
    'fe80::', // fe80::/10
    'febf:ffff:ffff:ffff:ffff:ffff:ffff:ffff',
    'fec0::', // fec0::/10
    'feff:ffff:ffff:ffff:ffff:ffff:ffff:ffff',
    'ff00::', // ff00::/8
    'ff02:0:0:0:0:0:0:1',
    'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff',
  ]) {
    assert.equal(isPrivateIp(ip), true, `${ip} は private 判定されるべき`)
  }
})

test('isPrivateIp: ブロック対象の IPv6 範囲のすぐ外は許可', () => {
  for (const ip of [
    '::2', // ::1 の直後
    'fbff:ffff:ffff:ffff:ffff:ffff:ffff:ffff', // fc00::/7 の直前
    'fe00::', // fc00::/7 の直後
    'fe7f:ffff:ffff:ffff:ffff:ffff:ffff:ffff', // fe80::/10 の直前
  ]) {
    assert.equal(isPrivateIp(ip), false, `${ip} は public 判定されるべき`)
  }
})

test('isPrivateIp: ゾーン ID 付きの IPv6 もブロック', () => {
  for (const ip of ['fe80::1%eth0', '::1%lo', '::ffff:127.0.0.1%lo']) {
    assert.equal(isPrivateIp(ip), true, `${ip} は private 判定されるべき`)
  }
})

test('isPrivateIp: IP として解釈できない値は安全側に倒してブロック', () => {
  for (const ip of ['', 'not-an-ip', '[::1]', '::ffff:7f00:1::', 'fe80::1%']) {
    assert.equal(isPrivateIp(ip), true, `"${ip}" は private 判定されるべき`)
  }
})

test('assertPublicUrl: http/https 以外のスキームを拒否', async () => {
  await assert.rejects(
    () => assertPublicUrl('file:///etc/passwd'),
    UnsafeUrlError,
  )
  await assert.rejects(
    () => assertPublicUrl('ftp://example.com/'),
    UnsafeUrlError,
  )
})

test('assertPublicUrl: IP リテラルのプライベート宛先を拒否', async () => {
  await assert.rejects(
    () => assertPublicUrl('http://169.254.169.254/latest/meta-data/'),
    UnsafeUrlError,
  )
  await assert.rejects(() => assertPublicUrl('http://[::1]/'), UnsafeUrlError)
})

test('assertPublicUrl: URL として解釈できない文字列を拒否', async () => {
  await assert.rejects(() => assertPublicUrl('not a url'), {
    name: 'UnsafeUrlError',
    message: 'Invalid URL',
  })
})

test('assertPublicUrl: パブリックな IP リテラルは名前解決せずに URL を返す', async (t) => {
  const lookup = t.mock.method(dns.promises, 'lookup', async () => {
    throw new Error('lookup should not be called')
  })

  const url = await assertPublicUrl('https://93.184.216.34/path')

  assert.ok(url instanceof URL)
  assert.equal(url.href, 'https://93.184.216.34/path')
  assert.equal(lookup.mock.callCount(), 0)
})

test('assertPublicUrl: 名前解決が失敗したホストを拒否', async (t) => {
  const lookup = t.mock.method(dns.promises, 'lookup', async () => {
    throw new Error('getaddrinfo ENOTFOUND example.com')
  })

  await assert.rejects(() => assertPublicUrl('https://example.com/'), {
    name: 'UnsafeUrlError',
    message: 'Failed to resolve hostname',
  })
  assert.equal(lookup.mock.callCount(), 1)
})

test('assertPublicUrl: 名前解決の結果が空のホストを拒否', async (t) => {
  const lookup = t.mock.method(dns.promises, 'lookup', async () => [])

  await assert.rejects(() => assertPublicUrl('https://example.com/'), {
    name: 'UnsafeUrlError',
    message: 'Failed to resolve hostname',
  })
  assert.equal(lookup.mock.callCount(), 1)
})

test('assertPublicUrl: 解決先にプライベートなアドレスを含むホストを拒否', async (t) => {
  // 先頭だけを調べる実装を見逃さないため、プライベートなアドレスを後ろに置く
  const lookup = t.mock.method(dns.promises, 'lookup', async () => [
    { address: '93.184.216.34', family: 4 },
    { address: '10.0.0.1', family: 4 },
  ])

  await assert.rejects(() => assertPublicUrl('https://example.com/'), {
    name: 'UnsafeUrlError',
    message: 'URL resolves to a private address',
  })
  assert.equal(lookup.mock.callCount(), 1)
})

test('assertPublicUrl: 解決先がすべてパブリックなら URL を返す', async (t) => {
  const lookup = t.mock.method(dns.promises, 'lookup', async () => [
    { address: '93.184.216.34', family: 4 },
    { address: '2606:4700:4700::1111', family: 6 },
  ])

  const url = await assertPublicUrl('https://example.com/path')

  assert.ok(url instanceof URL)
  assert.equal(url.href, 'https://example.com/path')
  assert.equal(lookup.mock.callCount(), 1)
  assert.deepEqual(lookup.mock.calls[0].arguments, [
    'example.com',
    { all: true },
  ])
})

test('safeLookup: 名前解決のエラーをそのまま callback に渡す', async (t) => {
  const error = Object.assign(new Error('getaddrinfo ENOTFOUND example.com'), {
    code: 'ENOTFOUND',
  })
  mockDnsLookup(t, (callback) => callback(error, []))

  const { err } = await runSafeLookup('example.com', {})

  assert.equal(err, error)
})

test('safeLookup: 解決先の2件目だけがプライベートでも UnsafeUrlError を渡す', async (t) => {
  // 先頭だけを調べる実装を見逃さないため、プライベートなアドレスを後ろに置く
  mockDnsLookup(t, (callback) =>
    callback(null, [
      { address: '93.184.216.34', family: 4 },
      { address: '10.0.0.1', family: 4 },
    ]),
  )

  const { err } = await runSafeLookup('example.com', {})

  assert.ok(err instanceof UnsafeUrlError)
  assert.equal(err.message, 'Blocked private address: 10.0.0.1')
})

test('safeLookup: 解決先がすべてパブリックで all: true なら解決結果の配列をそのまま返す', async (t) => {
  const addresses = [
    { address: '93.184.216.34', family: 4 },
    { address: '2606:4700:4700::1111', family: 6 },
  ]
  mockDnsLookup(t, (callback) => callback(null, addresses))

  const { err, address } = await runSafeLookup('example.com', { all: true })

  assert.equal(err, null)
  assert.equal(address, addresses)
})

test('safeLookup: 解決先がすべてパブリックで all を指定しないなら先頭の address と family を返す', async (t) => {
  // family の値で先頭を返したと区別できるよう、先頭を IPv6 にする
  mockDnsLookup(t, (callback) =>
    callback(null, [
      { address: '2606:4700:4700::1111', family: 6 },
      { address: '93.184.216.34', family: 4 },
    ]),
  )

  const { err, address, family } = await runSafeLookup('example.com', {})

  assert.equal(err, null)
  assert.equal(address, '2606:4700:4700::1111')
  assert.equal(family, 6)
})

test('safeLookup: dns.lookup を受け取った options に all: true を足して呼ぶ', async (t) => {
  const lookup = mockDnsLookup(t, (callback) =>
    callback(null, [{ address: '93.184.216.34', family: 4 }]),
  )

  await runSafeLookup('example.com', { family: 4 })

  assert.equal(lookup.mock.callCount(), 1)
  // 第3引数は safeLookup 内部の callback なので比べない
  assert.deepEqual(lookup.mock.calls[0].arguments.slice(0, 2), [
    'example.com',
    { family: 4, all: true },
  ])
})

test('safe dispatcher: IP リテラルのループバック宛先を接続時にブロック（リダイレクト先対策）', async () => {
  const dispatcher = createSafeDispatcher()
  const server = http.createServer((_q, s) => s.end('SECRET'))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const port = (server.address() as { port: number }).port
  try {
    await assert.rejects(
      fetch(`http://127.0.0.1:${port}/`, { dispatcher }),
      'ループバック宛先は拒否されるべき',
    )
  } finally {
    server.close()
  }
})

test('safe dispatcher: プライベートに名前解決されるホストを接続時にブロック（リダイレクト先対策）', async () => {
  const dispatcher = createSafeDispatcher()
  const server = http.createServer((_q, s) => s.end('SECRET'))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const port = (server.address() as { port: number }).port
  try {
    // localhost は 127.0.0.1 に解決される → safeLookup がブロックするはず
    await assert.rejects(
      fetch(`http://localhost:${port}/`, { dispatcher }),
      'localhost は private に解決されるため拒否されるべき',
    )
  } finally {
    server.close()
  }
})

test('safe dispatcher: IPv4-mapped のループバック宛先を接続時にブロック', async () => {
  const dispatcher = createSafeDispatcher()
  const server = http.createServer((_q, s) => s.end('SECRET'))
  await new Promise<void>((r) => server.listen(0, '::', () => r()))
  const port = (server.address() as { port: number }).port
  const url = `http://[::ffff:7f00:1]:${port}/`
  try {
    // サーバーに届かないだけの失敗を、ブロックされたと取り違えないため
    const reachable = await fetch(url)
    assert.equal(await reachable.text(), 'SECRET')

    await assert.rejects(fetch(url, { dispatcher }), (error: unknown) => {
      assert.ok(error instanceof Error)
      assert.ok(error.cause instanceof Error)
      assert.match(error.cause.message, /Blocked private address/)
      return true
    })
  } finally {
    await dispatcher.destroy()
    server.closeAllConnections()
    server.close()
  }
})
