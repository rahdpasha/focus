import type { StudySession } from "../types"
import type { AdvancedGoal } from "../storage/types"

export interface AdvancedGoalProgress {
  minutes: number
  targetMinutes: number
  percent: number
  remainingMinutes: number
  overdue: boolean
  completed: boolean
}

function safeDate(value: string | Date | null | undefined) {
  const date = value instanceof Date ? value : new Date(value ?? "")
  return Number.isNaN(date.getTime()) ? null : date
}

export function getAdvancedGoalProgress(
  goal: AdvancedGoal,
  sessions: StudySession[],
  now = new Date(),
): AdvancedGoalProgress {
  const createdAt = safeDate(goal.createdAt)
  const deadline = safeDate(goal.deadline?.length === 10 ? goal.deadline + "T23:59:59.999" : goal.deadline)

  const finishedAt = goal.status === "completed" ? safeDate(goal.completedAt) : null
  const seconds = sessions.reduce((total, session) => {
    if (goal.routineItemId && session.routineItemId !== goal.routineItemId) return total
    if (!session.completed) return total
    if (
      goal.subjectId &&
      session.subjectId !== goal.subjectId
    ) {
      return total
    }

    const completedAt = safeDate(session.completedAt)
    if (!completedAt) return total
    if (finishedAt && completedAt > finishedAt) return total
    if (createdAt && completedAt < createdAt) return total
    // Legacy timed challenges have a precise cutoff. A calendar due date stays
    // on the goal while the user continues working after that date.
    if (deadline && goal.deadline?.length !== 10 && completedAt > deadline) return total

    return total + Math.max(0, session.actualDuration || 0)
  }, 0)

  const minutes = Math.round(seconds / 60)
  const targetMinutes = goal.targetMinutes ?? 0
  const percent = targetMinutes ? Math.min(
    100,
    Math.round((minutes / targetMinutes) * 100),
  ) : 0

  const deadlinePassed = Boolean(
    deadline && now.getTime() > deadline.getTime(),
  )

  const completed =
    goal.status === "completed" || (targetMinutes > 0 && minutes >= targetMinutes)

  return {
    minutes,
    targetMinutes,
    percent,
    remainingMinutes: Math.max(0, targetMinutes - minutes),
    overdue: deadlinePassed && !completed,
    completed,
  }
}
