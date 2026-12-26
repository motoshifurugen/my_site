type OgImageItem = {
  url: string
}

// /api/og-fetch は ogImage を配列で返すが、単体のオブジェクトで来る場合も扱う
export type OgImage = OgImageItem | OgImageItem[]

// /api/og-fetch の応答（extractOpenGraph が取り出す6項目）。埋め込みリンクが読む
export type OpenGraphData = {
  ogTitle?: string
  ogDescription?: string
  ogImage?: OgImage
  ogUrl?: string
  requestUrl?: string
  favicon?: string
}
