import { getAllPosts } from '@/app/api/utils/getPostData'
import { MetadataRoute } from 'next'

// output: export ではビルド時に sitemap.xml として書き出す。
export const dynamic = 'force-static'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://furugen-island.com/my_site'
  const currentDate = new Date().toISOString()

  const defaultPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: currentDate,
    },
    {
      url: `${baseUrl}/profile`,
      lastModified: currentDate,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: currentDate,
    },
    {
      url: `${baseUrl}/skills`,
      lastModified: currentDate,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: currentDate,
    },
  ]

  const posts = await getAllPosts()

  const blogPages: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    lastModified: post.date ? new Date(post.date).toISOString() : currentDate,
  }))

  // 台所図鑑の紹介ページ（検索から入る人向け）。記事の後ろに置き、先頭5件と記事の並びは変えない。
  const appPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/mykitchen-free-trial`,
      lastModified: currentDate,
    },
  ]

  return [...defaultPages, ...blogPages, ...appPages]
}
