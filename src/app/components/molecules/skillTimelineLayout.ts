import type { Period } from '../../(pages)/skills/skills'

const TIMELINE_START_YEAR = 2019

export const buildTimelineYears = (
  max: number,
): { years: number[]; totalYears: number } => {
  const totalYears = max - TIMELINE_START_YEAR + 1
  const years = Array.from(
    { length: Math.ceil(totalYears) },
    (_, i) => TIMELINE_START_YEAR + i,
  )
  return { years, totalYears }
}

export const yearToLeftPercent = (year: number, totalYears: number): number =>
  ((year - TIMELINE_START_YEAR) / totalYears) * 100

export const periodToBarPercent = (
  period: Period,
  totalYears: number,
): { left: number; width: number } => ({
  left: yearToLeftPercent(period.start, totalYears),
  width: ((period.end - period.start + 0.1) / totalYears) * 100,
})
