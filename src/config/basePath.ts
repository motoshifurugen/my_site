// <img> の src や fetch の URL に手で付ける basePath（next/link と違い自動では付かない）。
import nextConfig from '../../next.config.mjs'

export const BASE_PATH: string = nextConfig.basePath || ''

// usePathname() の値がトップページ（basePath 付き・なしのどちらでも）かを返す。
export const isRootPathname = (pathname: string | null): boolean =>
  pathname === `${BASE_PATH}/` || pathname === '/'

// クライアントから叩く API の起点。NEXT_PUBLIC_API_URL が無ければ同じオリジンの
// `${BASE_PATH}/api` を使う。テストが実行中に env を差し替えるので、呼ぶたびに読む。
export const apiBaseUrl = (): string =>
  process.env.NEXT_PUBLIC_API_URL || `${BASE_PATH}/api`
