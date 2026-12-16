import { renderArticleOgImage } from '../ogImageRender'
import { getBlogArticle } from '../page.server'

// ビルド時に記事ごとの画像を書き出す。記事ページ（/blog/{slug}）の下の /blog/{slug}/og.png で
// 配信するため、src/app/api ではなく blog の下に置く。
export const dynamic = 'force-static'
export const dynamicParams = false

// route handler は自分のファイルが export した generateStaticParams だけを使う。
export { generateStaticParams } from '../page.server'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params
  const blogArticle = await getBlogArticle(slug)
  return renderArticleOgImage(blogArticle.title)
}
