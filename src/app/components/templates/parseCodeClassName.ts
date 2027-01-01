interface CodeClassName {
  language: string
  fileName: string | undefined
}

// MDX はフェンス ```bash:ターミナル を className "language-bash:ターミナル" にする
export const parseCodeClassName = (
  className: string | undefined,
): CodeClassName => {
  const [language, fileName] = (className || '')
    .replace('language-', '')
    .split(':')
  return { language, fileName }
}
