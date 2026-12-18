// <img> の src や fetch の URL に手で付ける basePath（next/link と違い自動では付かない）。
import nextConfig from '../../next.config.mjs'

export const BASE_PATH: string = nextConfig.basePath || ''

// usePathname() の値がトップページ（basePath 付き・なしのどちらでも）かを返す。
export const isRootPathname = (pathname: string | null): boolean =>
  pathname === `${BASE_PATH}/` || pathname === '/'
