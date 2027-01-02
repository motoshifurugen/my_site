import { BASE_PATH } from '@/config/basePath'

// RPG は全画面で遊ぶページで、アプリのプライバシーポリシー・利用規約・特定商取引法の
// ページはアプリ内から開かれる単独のページのため、サイトのヘッダーとフッターを出さない。
const CHROMELESS_PATH_PREFIXES: readonly string[] = [
  '/rpg',
  '/my-kitchen/privacy',
  '/hugmi/privacy',
  '/ng-word-checker/privacy',
  '/my-kitchen/terms',
  '/my-kitchen/legal',
]

// usePathname() の値は basePath 付き・無しのどちらでも来るため、両方を前方一致で調べる。
export const isChromelessPath = (pathname: string | null): boolean =>
  pathname !== null &&
  CHROMELESS_PATH_PREFIXES.some(
    (prefix) =>
      pathname.startsWith(`${BASE_PATH}${prefix}`) ||
      pathname.startsWith(prefix),
  )
