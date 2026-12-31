import { useI18n } from '../../../i18n/context'

// インターフェースの定義
export interface Period {
  start: number
  end: number
}

export interface Skill {
  name: string
  periods: Period[]
  total: number
}

export const sumPeriods = (periods: Period[]): number =>
  periods.reduce((sum, period) => sum + (period.end - period.start), 0)

export const sortByTotalDesc = (skills: Skill[]): Skill[] =>
  [...skills].sort((a, b) => b.total - a.total)

const toSkill = (name: string, periods: Period[]): Skill => ({
  name,
  periods,
  total: sumPeriods(periods),
})

// 月と目盛りの対応メモ
// 1月：
// 2月：+0.1
// 3月：+0.2
// 4月：+0.3
// 5月：+0.4
// 6月：+0.5
// 7月：+0.6
// 8月：+0.6
// 9月：+0.7
// 10月：+0.8
// 11月：+0.9
// 12月：+1.0
const max = 2025.6

export const useSkills = () => {
  const { t } = useI18n()

  const skills: Skill[] = [
    toSkill(t.skills.skillNames.php, [{ start: 2020.4, end: 2024.6 }]),
    toSkill(t.skills.skillNames.react, [
      { start: 2020.7, end: 2020.8 },
      { start: 2024.6, end: max },
    ]),
    toSkill(t.skills.skillNames.vue, [
      { start: 2020.8, end: 2023.6 },
      { start: 2024.4, end: max },
    ]),
    toSkill(t.skills.skillNames.unity, [{ start: 2021.6, end: 2021.7 }]),
    toSkill(t.skills.skillNames.python, [{ start: 2022.8, end: max }]),
    toSkill(t.skills.skillNames.flutter, [{ start: 2022.8, end: 2024.6 }]),
    toSkill(t.skills.skillNames.reactNative, [{ start: 2025.5, end: max }]),
  ]

  return sortByTotalDesc(skills)
}
