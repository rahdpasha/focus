export const unitLabels = {
  chapters: ['Chapters', 'بەشەکان'],
  lectures: ['Lectures', 'وانەکان'],
  pages: ['Pages', 'لاپەڕەکان'],
  lessons: ['Lessons', 'دەرسەکان'],
  videos: ['Videos', 'ڤیدیۆکان'],
  exercises: ['Exercises', 'ڕاهێنانەکان'],
  tasks: ['Tasks', 'ئەرکەکان'],
} as const
export type CountUnit = keyof typeof unitLabels
export type Counts = Partial<Record<CountUnit, number>>
export interface GoalMeasure {
  unit: CountUnit
  total: number
  current?: number
  asOf?: string
}
export function isCount(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= 1000000
}
export function readCounts(raw: unknown): Counts | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const counts: Counts = {}
  for (const unit of Object.keys(unitLabels) as CountUnit[]) {
    const n = (raw as Counts)[unit]
    if (isCount(n)) counts[unit] = n
  }
  return Object.keys(counts).length ? counts : undefined
}
export function readMeasure(raw: unknown): GoalMeasure | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const { unit, total, current, asOf } = raw as GoalMeasure
  if (!Object.hasOwn(unitLabels, unit) || !isCount(total) || total === 0) return undefined
  return {
    unit,
    total,
    current: isCount(current) ? current : undefined,
    asOf: typeof asOf === 'string' && Number.isFinite(Date.parse(asOf)) ? asOf : undefined,
  }
}
