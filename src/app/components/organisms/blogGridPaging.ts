import type { PostMeta } from '@/types/posts'

export const BLOG_GRID_PAGE_SIZE = 10

export const paginatePosts = (
  posts: readonly PostMeta[],
  visibleCount: number,
): { visiblePosts: PostMeta[]; hasMore: boolean } => ({
  visiblePosts: posts.slice(0, visibleCount),
  hasMore: visibleCount < posts.length,
})

export const nextVisibleCount = (visibleCount: number): number =>
  visibleCount + BLOG_GRID_PAGE_SIZE
