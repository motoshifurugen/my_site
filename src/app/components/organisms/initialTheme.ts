// 保存値が無いときだけ OS の設定に従う。'light' や想定外の値は利用者の選択とみなしてライトにする
export const resolveInitialDark = (
  stored: string | null,
  systemPrefersDark: boolean,
): boolean => {
  if (stored === null) {
    return systemPrefersDark
  }
  return stored === 'dark'
}
