import {
  assertPublicUrl,
  createSafeDispatcher,
  UnsafeUrlError,
} from '@/app/api/utils/validatePublicUrl'
import { NextRequest, NextResponse } from 'next/server'
// Node 組み込みの fetch は undici 8 の Agent（createSafeDispatcher）を dispatcher に使えないので、
// 同じ undici の fetch を使う
import { fetch, type Response } from 'undici'

import { getClientIP } from '../utils/clientIp'
import { checkRateLimit } from '../utils/rateLimit'
import {
  charsetFromContentType,
  extractOpenGraph,
  findMetaCharset,
} from './extractOpenGraph'

export const dynamic = 'force-dynamic'

const FETCH_TIMEOUT_MS = 5000
const MAX_HTML_BYTES = 1024 * 1024

const failedResponse = () =>
  NextResponse.json(
    { error: 'Failed to fetch Open Graph data' },
    { status: 500 },
  )

const isHtml = (contentType: string | null): boolean =>
  contentType?.split(';')[0].trim().toLowerCase() === 'text/html'

const declaresOversizedBody = (response: Response): boolean =>
  Number(response.headers.get('content-length')) > MAX_HTML_BYTES

// 上限を超えた時点で読むのをやめて undefined を返す（全部読んでから長さを比べない）
const readBodyWithinLimit = async (
  body: NonNullable<Response['body']>,
): Promise<Uint8Array | undefined> => {
  const reader = body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > MAX_HTML_BYTES) {
      await reader.cancel()
      return undefined
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

// 文字コードは content-type の charset → <meta charset> の順で決める。どちらもないか、
// TextDecoder が知らないラベルなら、HTML の既定として utf-8 で読む
const decodeHtml = (bytes: Uint8Array, contentType: string | null): string => {
  const label =
    charsetFromContentType(contentType) ??
    findMetaCharset(new TextDecoder('latin1').decode(bytes))
  if (label !== undefined) {
    try {
      return new TextDecoder(label).decode(bytes)
    } catch (e) {
      if (!(e instanceof RangeError)) throw e
    }
  }
  return new TextDecoder('utf-8').decode(bytes)
}

export const GET = async (req: NextRequest) => {
  try {
    const { searchParams } = new URL(req.url)
    const url = searchParams.get('url')

    if (!url) {
      return NextResponse.json({ error: 'Invalid URL' }, { status: 400 })
    }

    // SSRF 対策: http/https のみ許可し、プライベート/メタデータ宛先を拒否
    try {
      await assertPublicUrl(url)
    } catch (e) {
      if (e instanceof UnsafeUrlError) {
        return NextResponse.json({ error: e.message }, { status: 400 })
      }
      throw e
    }

    // (IP, endpoint) 単位のレート制限。上限到達時は外部へ取得に行かず 429 を返す
    const allowed = await checkRateLimit(getClientIP(req), 'ogFetch')
    if (!allowed) {
      return NextResponse.json(
        { error: 'リクエストが多すぎます。しばらくしてから再試行してください' },
        { status: 429 },
      )
    }

    // 接続層でも検証: リダイレクト先や DNS リバインディングによる
    // プライベート宛先到達を、TCP 接続が確立する前にブロックする
    const dispatcher = createSafeDispatcher()
    try {
      // signal は本文を読み終えるまで効く
      const response = await fetch(url, {
        dispatcher,
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: { accept: 'text/html' },
      })
      const contentType = response.headers.get('content-type')
      if (
        !response.ok ||
        !isHtml(contentType) ||
        declaresOversizedBody(response) ||
        response.body === null
      ) {
        await response.body?.cancel()
        return failedResponse()
      }

      const bytes = await readBodyWithinLimit(response.body)
      if (bytes === undefined) {
        return failedResponse()
      }

      // 相対 URL の基準は、リダイレクト後に実際に読んだページの URL（response.url）
      return NextResponse.json(
        extractOpenGraph(decodeHtml(bytes, contentType), response.url, url),
      )
    } finally {
      await dispatcher.close()
    }
  } catch (error) {
    console.error('Error fetching Open Graph data:', error)
    return failedResponse()
  }
}
