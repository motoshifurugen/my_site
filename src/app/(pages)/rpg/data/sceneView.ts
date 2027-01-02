// 描くものの判定に要る形だけを受け取り、テストで偽のシーンを渡せるようにする
type ViewScene<L> = { lines: readonly L[] }

type ChoiceScene = {
  lines: readonly unknown[]
  options?: readonly unknown[]
}

type CharacterHolder<C> = { characters?: readonly C[] }

type VisibleCharacters<C> = {
  shouldShowFrame: boolean
  characters: readonly C[]
}

export const getCurrentLine = <L>(scene: ViewScene<L>, lineIndex: number): L =>
  scene.lines[lineIndex] || scene.lines[0]

export const shouldShowChoices = (
  scene: ChoiceScene,
  lineIndex: number,
  isTextComplete: boolean,
): boolean =>
  (scene.options || []).length > 0 &&
  lineIndex === scene.lines.length - 1 &&
  isTextComplete

export const getVisibleCharacters = <C>(
  line: CharacterHolder<C>,
  scene: CharacterHolder<C>,
): VisibleCharacters<C> => ({
  shouldShowFrame:
    (line.characters !== undefined && line.characters.length > 0) ||
    (scene.characters !== undefined && scene.characters.length > 0),
  // 行の [] は truthy なのでシーンの配列へ進まない。移す前の ChapterPlayer と同じ結果にする（#674）
  characters: line.characters || scene.characters || [],
})
