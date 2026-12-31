// sumPeriods・sortByTotalDesc と useSkills の振る舞いを固定するテスト（Issue #649）。
//
// useSkills の total は periods とは別に手で書いていたため、periods を直して total を直し忘れると、
// ChartRow の年数の表示と SkillTimeline の並び順が periods と合わなくなっていた。
// total は periods の end - start の和から出し、total の大きい順に並べる。
// 並び順と toFixed(1) の表示は手で書いていたころと変えない。
//
// 実行: プロジェクトルートで `npm test`（node --import tsx --test）。

import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { I18nProvider } from '../../../i18n/context'
import { translations } from '../../../i18n/translations'
import { Locale } from '../../../i18n/types'
import { Period, Skill, sortByTotalDesc, sumPeriods, useSkills } from './skills'

interface SkillsProbeProps {
  onSkills: (skills: Skill[]) => void
}

const SkillsProbe = ({ onSkills }: SkillsProbeProps) => {
  onSkills(useSkills())
  return null
}

const collectSkills = (locale: Locale): Skill[] => {
  const collected: Skill[][] = []
  renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <SkillsProbe onSkills={(skills) => collected.push(skills)} />
    </I18nProvider>,
  )
  assert.equal(collected.length, 1, 'useSkills を 1 回だけ呼ぶ')
  return collected[0]
}

// sumPeriods を使わずに期待値を出す。sumPeriods の結果で sumPeriods 自身を確かめないため。
const expectedTotal = (periods: Period[]): number =>
  periods.reduce((sum, period) => sum + (period.end - period.start), 0)

const createSkill = (name: string, total: number): Skill => ({
  name,
  periods: [],
  total,
})

describe('sumPeriods', () => {
  test('should return 0 when periods is empty', () => {
    // Given: 期間がない
    const periods: Period[] = []
    // When: 合計する
    const total = sumPeriods(periods)
    // Then: 0 を返す
    assert.equal(total, 0)
  })

  test('should return end - start when there is one period', () => {
    // Given: 期間が 1 つ（2 進数で誤差なく表せる値）
    const periods: Period[] = [{ start: 2020.25, end: 2022.75 }]
    // When: 合計する
    const total = sumPeriods(periods)
    // Then: end - start を返す
    assert.equal(total, 2.5)
  })

  test('should add end - start of every period when there are several periods', () => {
    // Given: 長さの違う期間が 3 つ（最初だけ・最後だけを使うと別の値になる）
    const periods: Period[] = [
      { start: 2020, end: 2020.5 },
      { start: 2021, end: 2023 },
      { start: 2024.25, end: 2025.5 },
    ]
    // When: 合計する
    const total = sumPeriods(periods)
    // Then: 3 つの end - start の和を返す
    assert.equal(total, 0.5 + 2 + 1.25)
  })
})

describe('sortByTotalDesc', () => {
  test('should sort skills by total in descending order', () => {
    // Given: total がばらばらに並んだスキル
    const skills = [
      createSkill('one', 1),
      createSkill('three', 3),
      createSkill('two', 2),
    ]
    // When: 並べる
    const sorted = sortByTotalDesc(skills)
    // Then: total の大きい順に並ぶ
    assert.deepEqual(
      sorted.map((skill) => skill.name),
      ['three', 'two', 'one'],
    )
  })

  test('should keep the original order for skills with the same total', () => {
    // Given: total が同じスキルが 2 組ある
    const skills = [
      createSkill('firstOne', 1),
      createSkill('firstTwo', 2),
      createSkill('secondOne', 1),
      createSkill('secondTwo', 2),
      createSkill('thirdOne', 1),
    ]
    // When: 並べる
    const sorted = sortByTotalDesc(skills)
    // Then: total が同じものどうしは渡した順のまま
    assert.deepEqual(
      sorted.map((skill) => skill.name),
      ['firstTwo', 'secondTwo', 'firstOne', 'secondOne', 'thirdOne'],
    )
  })

  test('should not reorder the given array', () => {
    // Given: total の小さい順に並んだスキル
    const skills = [
      createSkill('one', 1),
      createSkill('two', 2),
      createSkill('three', 3),
    ]
    // When: 並べる
    sortByTotalDesc(skills)
    // Then: 渡した配列の並びは変わらない
    assert.deepEqual(
      skills.map((skill) => skill.name),
      ['one', 'two', 'three'],
    )
  })
})

describe('useSkills', () => {
  for (const locale of ['ja', 'en'] as const) {
    test(`should set each total to the sum of end - start of its periods when locale is ${locale}`, () => {
      // Given: useSkills の 7 件のスキル
      // When: locale を指定して useSkills を呼ぶ
      const skills = collectSkills(locale)
      // Then: どのスキルも total が periods の end - start の和と等しい
      assert.equal(skills.length, 7)
      skills.forEach((skill) => {
        assert.equal(
          skill.total,
          expectedTotal(skill.periods),
          `${skill.name} の total が periods の和であること`,
        )
      })
    })

    test(`should keep the current order of skills when locale is ${locale}`, () => {
      // Given: その言語のスキル名
      const names = translations[locale].skills.skillNames
      // When: locale を指定して useSkills を呼ぶ
      const skills = collectSkills(locale)
      // Then: 年数の長い順の php, vue, python, flutter, react, unity, reactNative のまま
      assert.deepEqual(
        skills.map((skill) => skill.name),
        [
          names.php,
          names.vue,
          names.python,
          names.flutter,
          names.react,
          names.unity,
          names.reactNative,
        ],
      )
    })

    test(`should keep the displayed years when locale is ${locale}`, () => {
      // Given: useSkills の 7 件のスキル
      // When: locale を指定して useSkills を呼ぶ
      const skills = collectSkills(locale)
      // Then: ChartRow が表示する toFixed(1) の値は手で書いていたころと同じ
      assert.deepEqual(
        skills.map((skill) => skill.total.toFixed(1)),
        ['4.2', '4.0', '2.8', '1.8', '1.1', '0.1', '0.1'],
      )
    })
  }
})
