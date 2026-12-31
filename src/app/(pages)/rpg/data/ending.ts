// エンディング画面に出すものと、第6章のルートを決める選択の場面の位置。
// テスト（node --test）は PNG を読めないので、このファイルは画像を import しない。
// 背景のキーと画像の対応は ChapterPlayer が持つ。

import { chapter5 } from './chapter5'
import { chapter5 as chapter5Eng } from './chapter5_eng'
import type { Chapter6Route, Language } from './chapters'

export type EndingBackgroundKey =
  'rain_road' | 'night_platform' | 'after_cafe' | 'blue_sky'

type EndingView = {
  label: string
  backgroundKey: EndingBackgroundKey
  backgroundAlt: string
}

// 第6章のルートは第5章（章の番号 4）の最後のシーンにある選択肢で決める
export const CHAPTER6_CHOICE_CHAPTER_INDEX = 4

const CHAPTER5_BY_LANGUAGE: Record<Language, typeof chapter5> = {
  ja: chapter5,
  en: chapter5Eng,
}

export const getEndingView = (route: Chapter6Route): EndingView => {
  switch (route) {
    case 'bad_end':
      return {
        label: 'Bad End',
        backgroundKey: 'rain_road',
        backgroundAlt: 'Rain Road',
      }
    case 'true_end':
      // alt が背景（night_platform）と合っていないのは移す前の出力のまま（#656）
      return {
        label: 'True End',
        backgroundKey: 'night_platform',
        backgroundAlt: 'Blue Sky',
      }
    case 'another_end':
      return {
        label: 'Another End',
        backgroundKey: 'after_cafe',
        backgroundAlt: 'After Cafe',
      }
    case null:
      return {
        label: 'Another End',
        backgroundKey: 'blue_sky',
        backgroundAlt: 'After Cafe',
      }
  }
}

export const getChapter6ChoiceSceneIndex = (language: Language): number =>
  CHAPTER5_BY_LANGUAGE[language].scenes.length - 1

export const isChapter6ChoiceScene = (
  chapterIndex: number,
  sceneIndex: number,
  language: Language,
): boolean =>
  chapterIndex === CHAPTER6_CHOICE_CHAPTER_INDEX &&
  sceneIndex === getChapter6ChoiceSceneIndex(language)
