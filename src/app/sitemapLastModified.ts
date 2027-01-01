// 日付として読めない frontmatter の date で toISOString() が RangeError を投げ、静的ビルドが落ちるのを防ぐ
export const toLastModified = (
  date: string | undefined,
  fallback: string,
): string => {
  if (!date) return fallback
  const parsed = new Date(date)
  return Number.isNaN(parsed.getTime()) ? fallback : parsed.toISOString()
}
