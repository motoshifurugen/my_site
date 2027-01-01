import { getAllPosts } from '@/app/api/utils/getPostData'
import { SITE_URL, articleUrl } from '@/config/site'
import { MetadataRoute } from 'next'
import { toLastModified } from './sitemapLastModified'

// リクエストごとに作らず、ビルド時に sitemap.xml として書き出す。
export const dynamic = 'force-static'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const currentDate = new Date().toISOString()

  const defaultPages: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: currentDate,
    },
    {
      url: `${SITE_URL}/profile`,
      lastModified: currentDate,
    },
    {
      url: `${SITE_URL}/blog`,
      lastModified: currentDate,
    },
    {
      url: `${SITE_URL}/skills`,
      lastModified: currentDate,
    },
    {
      url: `${SITE_URL}/contact`,
      lastModified: currentDate,
    },
  ]

  const posts = await getAllPosts()

  const blogPages: MetadataRoute.Sitemap = posts.map((post) => ({
    url: articleUrl(post.slug),
    lastModified: toLastModified(post.date, currentDate),
  }))

  // 台所図鑑の紹介ページ（検索から入る人向け）。記事の後ろに置き、先頭5件と記事の並びは変えない。
  const appPages: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/mykitchen-free-trial`,
      lastModified: currentDate,
    },
  ]

  return [...defaultPages, ...blogPages, ...appPages]
}
