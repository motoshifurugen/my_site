import { NextResponse } from 'next/server'
import { buildPostSearchIndex } from '../searchIndex'

// ビルド時に書き出す。ArticleList が /blog/search-index.json を読むので、
// src/app/api ではなく blog の下に置く。
export const dynamic = 'force-static'

export async function GET(): Promise<NextResponse> {
  return NextResponse.json(await buildPostSearchIndex())
}
