import type { ScoreTest, SkillType } from '../types'

export const WIDTH = 320
export const HEIGHT = 200
export const PADDING_LEFT = 35
export const PADDING_RIGHT = 20
export const PADDING_TOP = 20
export const PADDING_BOTTOM = 30

// 点が1件だけのときは (count - 1) が 0 になり x が NaN になるため、左端に置く
export const xForIndex = (index: number, count: number): number =>
  count <= 1
    ? PADDING_LEFT
    : (index / (count - 1)) * (WIDTH - PADDING_LEFT - PADDING_RIGHT) +
      PADDING_LEFT

export const yForScore = (
  score: number,
  minScore: number,
  maxScore: number,
): number =>
  HEIGHT -
  ((score - minScore) / (maxScore - minScore)) *
    (HEIGHT - PADDING_TOP - PADDING_BOTTOM) -
  PADDING_BOTTOM

export const getPathForSkill = (
  tests: ScoreTest[],
  skill: SkillType,
  minScore: number,
  maxScore: number,
): string =>
  tests
    .map(
      (test, index) =>
        `${xForIndex(index, tests.length)},${yForScore(test[skill], minScore, maxScore)}`,
    )
    .join(' ')
