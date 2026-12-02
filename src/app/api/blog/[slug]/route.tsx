import {
  getAllSlugs,
  getPostBySlug,
  isValidSlug,
  postExists,
} from '@/app/api/utils/getPostData'
import { NextRequest, NextResponse } from 'next/server'

const GET = async (
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) => {
  const { slug } = await params

  // パストラバーサル対策: 不正な slug は 404
  if (!isValidSlug(slug)) {
    return new NextResponse(null, { status: 404 })
  }

  try {
    // getPostBySlug は記事が無いと例外を投げ、catch で 500 になってしまうので先に確かめる
    if (!postExists(slug)) {
      return new NextResponse(null, { status: 404 })
    }

    const blogArticle = await getPostBySlug(slug)

    return new NextResponse(JSON.stringify(blogArticle), { status: 200 })
  } catch (error) {
    return new NextResponse(null, { status: 500 })
  }
}

// generateStaticParams 関数の追加
export const generateStaticParams = async () => {
  const slugs = await getAllSlugs()
  return slugs.map((slug: string) => ({ slug }))
}

export { GET }
