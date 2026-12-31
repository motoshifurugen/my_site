// Issue #656: ChapterPlayer から data/ending.ts へ移すエンディング画面の分岐の動きを固定する。
//
// - getEndingView: 第6章のルートから、見出し・背景のキー・背景の alt を返す
//   true_end の alt が 'Blue Sky' で背景が night_platform という食い違いは、
//   移す前の ChapterPlayer の出力のまま残す（文言を直すのはこの issue の外）
// - getChapter6ChoiceSceneIndex: 「Return to the Choice」で戻る第5章のシーンの番号を言語ごとに返す
// - isChapter6ChoiceScene: 章・シーンの番号が、第6章のルートを決める選択の場面かを返す
// - CHAPTER6_CHOICE_CHAPTER_INDEX: 選択の場面がある章（第5章）の番号
//
// 移す前の ChapterPlayer と同じ値を返すことを確かめる。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chapter5 } from './chapter5'
import { chapter5 as chapter5Eng } from './chapter5_eng'
import { type Chapter6Route, getChapters, type Language } from './chapters'
import {
  CHAPTER6_CHOICE_CHAPTER_INDEX,
  getChapter6ChoiceSceneIndex,
  getEndingView,
  isChapter6ChoiceScene,
} from './ending'

const LANGUAGES: Language[] = ['ja', 'en']

const CHAPTER5_BY_LANGUAGE = { ja: chapter5, en: chapter5Eng }

test("getEndingView: bad_end なら 'Bad End'、rain_road、'Rain Road'", () => {
  // Given: 第6章で bad_end のルートを選んだ
  // When: エンディング画面に出すものを求める
  // Then: 移す前と同じ見出し・背景・alt
  assert.deepEqual(getEndingView('bad_end'), {
    label: 'Bad End',
    backgroundKey: 'rain_road',
    backgroundAlt: 'Rain Road',
  })
})

test("getEndingView: true_end なら 'True End'、night_platform、alt は今のまま 'Blue Sky'", () => {
  // Given: 第6章で true_end のルートを選んだ
  // When: エンディング画面に出すものを求める
  // Then: 背景は night_platform、alt は移す前の出力どおり 'Blue Sky'（'Night Platform' に直さない）
  assert.deepEqual(getEndingView('true_end'), {
    label: 'True End',
    backgroundKey: 'night_platform',
    backgroundAlt: 'Blue Sky',
  })
})

test("getEndingView: another_end なら 'Another End'、after_cafe、'After Cafe'", () => {
  // Given: 第6章で another_end のルートを選んだ
  // When: エンディング画面に出すものを求める
  // Then: 移す前と同じ見出し・背景・alt
  assert.deepEqual(getEndingView('another_end'), {
    label: 'Another End',
    backgroundKey: 'after_cafe',
    backgroundAlt: 'After Cafe',
  })
})

test("getEndingView: ルートが null なら 'Another End'、blue_sky、'After Cafe'", () => {
  // Given: 第6章のルートが決まっていない
  // When: エンディング画面に出すものを求める
  // Then: 見出しと alt は another_end と同じだが、背景だけは blue_sky
  assert.deepEqual(getEndingView(null), {
    label: 'Another End',
    backgroundKey: 'blue_sky',
    backgroundAlt: 'After Cafe',
  })
})

test('getEndingView: 4 つのルートで背景のキーがすべて異なる', () => {
  const routes: Chapter6Route[] = ['bad_end', 'true_end', 'another_end', null]
  // Given: 4 つのルート
  // When: それぞれの背景のキーを求める
  // Then: null も another_end と同じ after_cafe にはならず、4 つとも別のキー
  const keys = routes.map((route) => getEndingView(route).backgroundKey)
  assert.equal(new Set(keys).size, routes.length)
})

test('CHAPTER6_CHOICE_CHAPTER_INDEX: 移す前と同じ 4 で、両方の言語で第5章を指す', () => {
  // Given: 移す前の「Return to the Choice」は章の番号 4 に戻していた
  // When: 選択の場面がある章の番号を読む
  // Then: 4
  assert.equal(CHAPTER6_CHOICE_CHAPTER_INDEX, 4)
  for (const language of LANGUAGES) {
    // Given: 第6章のルートが決まる前の章の一覧
    // When: 選択の場面がある章の番号で章を引く
    // Then: その言語の第5章
    assert.equal(
      getChapters(language, null)[CHAPTER6_CHOICE_CHAPTER_INDEX],
      CHAPTER5_BY_LANGUAGE[language],
      language,
    )
  }
})

test("getChapter6ChoiceSceneIndex: 'ja' なら日本語の第5章の最後のシーン", () => {
  // Given: 言語が日本語
  // When: 「Return to the Choice」で戻るシーンの番号を求める
  // Then: 日本語の第5章の最後のシーン
  assert.equal(getChapter6ChoiceSceneIndex('ja'), chapter5.scenes.length - 1)
})

test("getChapter6ChoiceSceneIndex: 'en' なら英語の第5章の最後のシーン", () => {
  // Given: 言語が英語
  // When: 「Return to the Choice」で戻るシーンの番号を求める
  // Then: 英語の第5章の最後のシーン
  assert.equal(getChapter6ChoiceSceneIndex('en'), chapter5Eng.scenes.length - 1)
})

test('getChapter6ChoiceSceneIndex: 戻る先は第6章の 3 つのルートを選ぶ選択肢のあるシーン', () => {
  for (const language of LANGUAGES) {
    // Given: その言語で表示する第5章
    const chapter = getChapters(language, null)[CHAPTER6_CHOICE_CHAPTER_INDEX]
    // When: 戻るシーンの番号でシーンを引く
    const scene = chapter.scenes[getChapter6ChoiceSceneIndex(language)]
    // Then: bad_end・true_end・another_end の選択肢を持つシーン
    assert.deepEqual(
      scene.options?.map((option) => option.choiceId),
      ['bad_end', 'true_end', 'another_end'],
      language,
    )
  }
})

test('isChapter6ChoiceScene: 第5章の最後のシーンなら true', () => {
  for (const language of LANGUAGES) {
    const lastSceneIndex = CHAPTER5_BY_LANGUAGE[language].scenes.length - 1
    // Given: 第5章（番号 4）の最後のシーンにいる
    // When: 第6章のルートを決める選択の場面かを判定する
    // Then: true
    assert.equal(
      isChapter6ChoiceScene(4, lastSceneIndex, language),
      true,
      language,
    )
  }
})

test('isChapter6ChoiceScene: 第5章でも最後のシーンの前後なら false', () => {
  for (const language of LANGUAGES) {
    const lastSceneIndex = CHAPTER5_BY_LANGUAGE[language].scenes.length - 1
    for (const sceneIndex of [lastSceneIndex - 1, lastSceneIndex + 1]) {
      // Given: 第5章だが、最後のシーンの 1 つ前か 1 つ後
      // When: 第6章のルートを決める選択の場面かを判定する
      // Then: false（章の番号だけでは判定しない）
      assert.equal(
        isChapter6ChoiceScene(4, sceneIndex, language),
        false,
        `${language} scene ${sceneIndex}`,
      )
    }
  }
})

test('isChapter6ChoiceScene: 第5章の最後と同じシーン番号でも、ほかの章なら false', () => {
  for (const language of LANGUAGES) {
    const lastSceneIndex = CHAPTER5_BY_LANGUAGE[language].scenes.length - 1
    for (const chapterIndex of [3, 5]) {
      // Given: 第4章か第6章で、シーンの番号は第5章の最後と同じ
      // When: 第6章のルートを決める選択の場面かを判定する
      // Then: false（シーンの番号だけでは判定しない）
      assert.equal(
        isChapter6ChoiceScene(chapterIndex, lastSceneIndex, language),
        false,
        `${language} chapter ${chapterIndex}`,
      )
    }
  }
})

test('isChapter6ChoiceScene: 「Return to the Choice」の戻り先は選択の場面', () => {
  for (const language of LANGUAGES) {
    // Given: 「Return to the Choice」で戻る章とシーン
    // When: 第6章のルートを決める選択の場面かを判定する
    // Then: true（戻った先で選択をやり直せる）
    assert.equal(
      isChapter6ChoiceScene(
        CHAPTER6_CHOICE_CHAPTER_INDEX,
        getChapter6ChoiceSceneIndex(language),
        language,
      ),
      true,
      language,
    )
  }
})
