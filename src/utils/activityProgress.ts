import { readCounts, type Counts } from './goalMeasures.ts'
export interface ActivityScope {
  subjectId: string
  routineItemId?: string
}

export interface ProgressFields {
  stoppedAt: string
  nextStep: string
  note: string
}

export interface ProgressEntry extends ActivityScope, ProgressFields {
  id: string
  createdAt: string
  counts?: Counts
  sessionId?: string
}

export function sameActivity(a: ActivityScope, b: ActivityScope) {
  return a.subjectId === b.subjectId && a.routineItemId === b.routineItemId
}

export function progressHistory(entries: ProgressEntry[], scope: ActivityScope) {
  return entries.filter(entry => sameActivity(entry, scope))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
}

export function readProgressEntries(raw: unknown): ProgressEntry[] {
  if (!Array.isArray(raw)) return []
  const entries = new Map<string, ProgressEntry>()
  for (const value of raw) {
    if (!value || typeof value !== 'object') continue
    const { id, subjectId, routineItemId, sessionId, createdAt } = value
    const clean = (field: unknown, limit: number) =>
      typeof field === 'string' ? field.trim().slice(0, limit) : ''
    const stoppedAt = clean(value.stoppedAt, 300)
    const nextStep = clean(value.nextStep, 300)
    const counts = readCounts(value.counts)
    if ((!stoppedAt && !nextStep && !counts) || typeof id !== 'string' || !id ||
      typeof subjectId !== 'string' || !subjectId ||
      (routineItemId != null && (typeof routineItemId !== 'string' || !routineItemId)) ||
      typeof createdAt !== 'string' || !Number.isFinite(Date.parse(createdAt))) continue
    entries.set(id, { id, subjectId, counts, routineItemId: routineItemId ?? undefined,
      sessionId: typeof sessionId === 'string' ? sessionId : undefined,
      createdAt: new Date(createdAt).toISOString(), stoppedAt, nextStep, note: clean(value.note, 1000) })
  }
  return [...entries.values()]
}

export function calendarDayOffset(saved: Date, today: Date) {
  const midnight = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  return (midnight(today) - midnight(saved)) / 86400000
}
