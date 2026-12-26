import type { OpenGraphData } from '@/types/openGraph'

// HTML パーサーの依存を持たず（Issue #603）、<head> の meta・link・title だけを先頭から1回読む。
// コメント・script・style の中身と title の中身は要素として読まず、</head> か <body で止まる。

type HeadTag = {
  name: 'meta' | 'link'
  attributes: Map<string, string>
}

type HeadContent = {
  tags: HeadTag[]
  title?: string
}

// 名前付き文字参照の全表は持たず、よく使うものだけを戻す。表にないものはそのまま残す
const NAMED_CHARACTER_REFERENCES = new Map<string, string>([
  ['amp', '&'],
  ['lt', '<'],
  ['gt', '>'],
  ['quot', '"'],
  ['apos', "'"],
  ['nbsp', ' '],
  ['copy', '©'],
  ['hellip', '…'],
  ['mdash', '—'],
  ['ndash', '–'],
  ['laquo', '«'],
  ['raquo', '»'],
  ['lsquo', '‘'],
  ['rsquo', '’'],
  ['ldquo', '“'],
  ['rdquo', '”'],
  ['middot', '·'],
  ['yen', '¥'],
])

const REPLACEMENT_CHARACTER = '�'
const MAX_CODE_POINT = 0x10ffff

const CHARACTER_REFERENCE =
  /&(?:#(\d+)|#[xX]([0-9a-fA-F]+)|([a-zA-Z][a-zA-Z0-9]*));/g

const toCharacter = (codePoint: number): string => {
  const isSurrogate = codePoint >= 0xd800 && codePoint <= 0xdfff
  if (codePoint === 0 || codePoint > MAX_CODE_POINT || isSurrogate) {
    return REPLACEMENT_CHARACTER
  }
  return String.fromCodePoint(codePoint)
}

// 1回の置換で戻すので、`&amp;lt;` は `&lt;` になり `<` にはならない
const decodeCharacterReferences = (text: string): string =>
  text.replace(
    CHARACTER_REFERENCE,
    (reference, decimal?: string, hex?: string, name?: string) => {
      if (decimal !== undefined)
        return toCharacter(Number.parseInt(decimal, 10))
      if (hex !== undefined) return toCharacter(Number.parseInt(hex, 16))
      return NAMED_CHARACTER_REFERENCES.get(name as string) ?? reference
    },
  )

const normalizeText = (text: string): string =>
  decodeCharacterReferences(text).trim()

const WHITESPACE = /[\t\n\f\r ]/
const TAG_NAME_START = /[a-zA-Z]/
const TAG_NAME_CHAR = /[a-zA-Z0-9-]/

const isWhitespace = (char: string): boolean => WHITESPACE.test(char)

// タグ名で始まらない `<`（`<!doctype` や地の文の `<`）は空文字を返す
const readTagName = (html: string, start: number): string => {
  if (!TAG_NAME_START.test(html[start] ?? '')) return ''
  let i = start + 1
  while (i < html.length && TAG_NAME_CHAR.test(html[i])) i++
  return html.slice(start, i)
}

type ParsedTag = {
  attributes: Map<string, string>
  end: number
}

// `<name` の直後から `>` までの属性を読む。引用符の中の `>` ではタグを終えない
const parseAttributes = (html: string, start: number): ParsedTag => {
  const attributes = new Map<string, string>()
  let i = start
  while (i < html.length) {
    while (i < html.length && (isWhitespace(html[i]) || html[i] === '/')) i++
    if (i >= html.length || html[i] === '>') break

    const nameStart = i
    while (
      i < html.length &&
      !isWhitespace(html[i]) &&
      !['=', '>', '/'].includes(html[i])
    ) {
      i++
    }
    const name = html.slice(nameStart, i).toLowerCase()
    while (i < html.length && isWhitespace(html[i])) i++

    let value = ''
    if (html[i] === '=') {
      i++
      while (i < html.length && isWhitespace(html[i])) i++
      const quote = html[i]
      if (quote === '"' || quote === "'") {
        const close = html.indexOf(quote, i + 1)
        const valueEnd = close === -1 ? html.length : close
        value = html.slice(i + 1, valueEnd)
        i = valueEnd + 1
      } else {
        const valueStart = i
        while (i < html.length && !isWhitespace(html[i]) && html[i] !== '>') {
          i++
        }
        value = html.slice(valueStart, i)
      }
    }
    // 同じ名前の属性が重なったときは HTML の解析と同じく最初のものを使う
    if (name !== '' && !attributes.has(name)) attributes.set(name, value)
  }
  return { attributes, end: i + 1 }
}

const RAW_TEXT_ELEMENTS = new Set(['script', 'style', 'title'])

const readHead = (html: string): HeadContent => {
  const lowerHtml = html.toLowerCase()
  const tags: HeadTag[] = []
  let title: string | undefined
  let i = 0
  while (i < html.length) {
    const open = html.indexOf('<', i)
    if (open === -1) break

    if (html.startsWith('<!--', open)) {
      const close = html.indexOf('-->', open + 4)
      if (close === -1) break
      i = close + 3
      continue
    }

    const isEndTag = html[open + 1] === '/'
    const nameStart = open + (isEndTag ? 2 : 1)
    const rawName = readTagName(html, nameStart)
    if (rawName === '') {
      i = open + 1
      continue
    }
    const name = rawName.toLowerCase()
    if (isEndTag && name === 'head') break
    if (!isEndTag && name === 'body') break

    const { attributes, end } = parseAttributes(
      html,
      nameStart + rawName.length,
    )
    i = end
    if (isEndTag) continue

    if (RAW_TEXT_ELEMENTS.has(name)) {
      const close = lowerHtml.indexOf(`</${name}`, i)
      const contentEnd = close === -1 ? html.length : close
      if (name === 'title' && title === undefined) {
        title = html.slice(i, contentEnd)
      }
      i = contentEnd
      continue
    }

    if (name === 'meta' || name === 'link') tags.push({ name, attributes })
  }
  return { tags, title }
}

const resolveUrl = (value: string, baseUrl: string): string | undefined =>
  URL.canParse(value, baseUrl) ? new URL(value, baseUrl).href : undefined

const hasIconRel = (tag: HeadTag): boolean =>
  (tag.attributes.get('rel') ?? '')
    .toLowerCase()
    .split(/[\t\n\f\r ]+/)
    .includes('icon')

// href がない・空の icon は飛ばす。空文字を URL として解決するとページ自身の URL になるため
const findFavicon = (tags: HeadTag[], pageUrl: string): string => {
  for (const tag of tags) {
    if (tag.name !== 'link' || !hasIconRel(tag)) continue
    const rawHref = normalizeText(tag.attributes.get('href') ?? '')
    if (rawHref === '') continue
    const href = resolveUrl(rawHref, pageUrl)
    if (href !== undefined) return href
  }
  return new URL('/favicon.ico', pageUrl).href
}

// og のキーは property、なければ name から取る。content が空のものは読み飛ばし、最初の値を使う
const collectMetaContents = (tags: HeadTag[]): Map<string, string> => {
  const contents = new Map<string, string>()
  for (const tag of tags) {
    if (tag.name !== 'meta') continue
    const key = (
      tag.attributes.get('property') ?? tag.attributes.get('name')
    )?.toLowerCase()
    const content = normalizeText(tag.attributes.get('content') ?? '')
    if (key === undefined || content === '' || contents.has(key)) continue
    contents.set(key, content)
  }
  return contents
}

// HTTP の content-type ヘッダーと <meta http-equiv="Content-Type"> の content は同じ書式なので、
// charset の取り出しはこの1か所で行う。charset="…" や charset='…' の引用符は外す
export function charsetFromContentType(
  contentType: string | null,
): string | undefined {
  return /charset=["']?([^;"'\s]+)/i.exec(contentType ?? '')?.[1]
}

export function findMetaCharset(html: string): string | undefined {
  for (const tag of readHead(html).tags) {
    if (tag.name !== 'meta') continue
    const charset = tag.attributes.get('charset')?.trim()
    if (charset) return charset
    if (tag.attributes.get('http-equiv')?.toLowerCase() === 'content-type') {
      const declared = charsetFromContentType(
        tag.attributes.get('content') ?? null,
      )
      if (declared !== undefined) return declared
    }
  }
  return undefined
}

export function extractOpenGraph(
  html: string,
  pageUrl: string,
  requestUrl: string,
): OpenGraphData {
  const { tags, title } = readHead(html)
  const meta = collectMetaContents(tags)

  const titleText = title === undefined ? '' : normalizeText(title)
  const ogImage = meta.get('og:image')
  const ogImageUrl =
    ogImage === undefined ? undefined : resolveUrl(ogImage, pageUrl)

  return {
    ogTitle: meta.get('og:title') ?? (titleText === '' ? undefined : titleText),
    ogDescription: meta.get('og:description') ?? meta.get('description'),
    ogImage: ogImageUrl === undefined ? undefined : [{ url: ogImageUrl }],
    ogUrl: meta.get('og:url'),
    requestUrl,
    favicon: findFavicon(tags, pageUrl),
  }
}
