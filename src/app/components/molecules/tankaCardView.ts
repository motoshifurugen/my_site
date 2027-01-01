import type { TankaTag } from '@/types/tanka'

const CATEGORY_DISPLAY_NAMES: Record<string, string> = {
  kigo: '季語',
  emotion: '感情',
  theme: 'テーマ',
  place: '場所',
}

export const splitTankaLines = (tanka: string): string[] =>
  tanka.split('\n').filter((line) => line.trim())

export const groupTagsByCategory = (
  tags: TankaTag[],
): Record<string, TankaTag[]> =>
  tags.reduce<Record<string, TankaTag[]>>(
    (groups, tag) => ({
      ...groups,
      [tag.category]: [...(groups[tag.category] || []), tag],
    }),
    {},
  )

// category は DB の TEXT 列の値なので、未知の値は undefined にせずそのまま返す
export const getCategoryDisplayName = (category: string): string =>
  CATEGORY_DISPLAY_NAMES[category] || category

export const formatTankaDate = (createdAt: string): string =>
  new Date(createdAt).toLocaleDateString('ja-JP', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
