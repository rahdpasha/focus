import type { AdvancedGoal } from '../storage/types'
import type { StudySession } from '../types'
import { calendarDayOffset, progressHistory, type ProgressEntry } from './activityProgress.ts'
import { getAdvancedGoalProgress } from './advancedGoals.ts'

import { isCount, readMeasure } from './goalMeasures.ts'
export type GoalDraft = Omit<AdvancedGoal, 'id' | 'createdAt' | 'completedAt' | 'status'>
export type GoalExtras = Pick<AdvancedGoal, 'routineItemId' | 'measure'>
export type AddGoal = (
  title: string,
  targetMinutes: number | null,
  deadline: string | null,
  priority: AdvancedGoal['priority'],
  subjectId?: string,
  extras?: GoalExtras,
) => void

export function localDay(date: Date) {
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}
export function quickDue(kind: 'week' | 'month', now = new Date()) {
  const day = new Date(now)
  if (kind === 'week') day.setDate(day.getDate() + 7)
  else {
    const last = new Date(day.getFullYear(), day.getMonth() + 2, 0).getDate()
    day.setDate(1)
    day.setMonth(day.getMonth() + 1)
    day.setDate(Math.min(now.getDate(), last))
  }
  return localDay(day)
}

export function readGoals(raw: unknown): AdvancedGoal[] {
  const entries = new Map<string, AdvancedGoal>()
  for (const value of Array.isArray(raw) ? raw : []) {
    if (
      !value ||
      typeof value.id !== 'string' ||
      !value.id.trim() ||
      typeof value.title !== 'string' ||
      !value.title.trim() ||
      !['active', 'completed'].includes(value.status) ||
      !['low', 'medium', 'high'].includes(value.priority) ||
      typeof value.createdAt !== 'string' ||
      !Number.isFinite(Date.parse(value.createdAt))
    )
      continue
    const deadline = value.deadline || null
    if (deadline !== null && (typeof deadline !== 'string' || !Number.isFinite(Date.parse(deadline))))
      continue
    const measure = readMeasure(value.measure)
    entries.set(value.id, {
      completedAt:
        typeof value.completedAt === 'string' && Number.isFinite(Date.parse(value.completedAt))
          ? value.completedAt
          : undefined,
      id: value.id,
      title: value.title.trim(),
      deadline,
      priority: value.priority,
      status: value.status,
      createdAt: value.createdAt,
      subjectId: (typeof value.subjectId === 'string' && value.subjectId) || undefined,
      routineItemId: (typeof value.routineItemId === 'string' && value.routineItemId) || undefined,
      targetMinutes:
        !measure && isCount(value.targetMinutes) && value.targetMinutes > 0 ? value.targetMinutes : null,
      measure,
    })
  }
  return [...entries.values()]
}

export function goalView(
  goal: AdvancedGoal,
  sessions: StudySession[],
  entries: ProgressEntry[],
  now = new Date(),
) {
  const date = goal.deadline
    ? new Date(goal.deadline.length === 10 ? goal.deadline + 'T12:00:00' : goal.deadline)
    : null
  const days = date ? calendarDayOffset(now, date) : null
  const history = goal.subjectId
    ? progressHistory(entries, { subjectId: goal.subjectId, routineItemId: goal.routineItemId })
    : []
  const visibleHistory =
    goal.status === 'completed' && goal.completedAt
      ? history.filter((entry) => Date.parse(entry.createdAt) <= Date.parse(goal.completedAt!))
      : history
  const metric = goal.measure
  const report =
    metric &&
    visibleHistory.find(
      (entry) =>
        entry.counts?.[metric.unit] !== undefined &&
        (!metric.asOf || Date.parse(entry.createdAt) >= Date.parse(metric.asOf)),
    )
  const minutes = goal.targetMinutes ? getAdvancedGoalProgress(goal, sessions, now) : null
  const current = metric ? (report?.counts?.[metric.unit] ?? metric.current) : minutes?.minutes
  const total = metric?.total ?? minutes?.targetMinutes
  const complete = goal.status === 'completed' || Boolean(minutes?.completed)
  return {
    goal,
    date,
    days,
    current,
    total,
    complete,
    next: visibleHistory[0]?.nextStep || undefined,
    overdue: !complete && date !== null && (goal.deadline?.length === 10 ? (days ?? 0) < 0 : date < now),
  }
}
export type GoalView = ReturnType<typeof goalView>
export function byDeadline(a: GoalView, b: GoalView) {
  return (
    (a.date?.getTime() ?? Infinity) - (b.date?.getTime() ?? Infinity) ||
    a.goal.title.localeCompare(b.goal.title) ||
    a.goal.id.localeCompare(b.goal.id)
  )
}
