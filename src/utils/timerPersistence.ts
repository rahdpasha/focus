import type { ActivityScope } from './activityProgress'

export type TimerMode = 'focus' | 'shortBreak' | 'longBreak'

export interface TimerSnapshot {
  version: 1
  subjectId?: string
  routineItemId?: string
  routineDate?: string
  subjectName: string
  sessionClientId?: string | null
  focusDuration: number
  duration: number
  timeRemaining: number
  mode: TimerMode
  completedFocusSessions: number
  isStudying: boolean
  isPaused: boolean
  timerEndAt: number | null
  sessionStartedAt: number | null
  pausedSeconds: number
  pauseStartedAt: number | null
  pauseBaseSeconds: number
  interruptionCount: number
  isCompleted?: boolean
  lastFocusSessionId?: string | null
  lastCompletedSeconds?: number | null
}

export const TIMER_STORAGE_KEY = 'focus.activeTimer.v1'

// The clock, not the number of setInterval callbacks, determines elapsed time.
// Background tabs and installed PWAs may stop receiving timer callbacks.
export function remainingFromClock(
  endAt: number | null,
  fallbackSeconds: number,
  now: number = Date.now(),
): number {
  if (endAt === null) return fallbackSeconds
  return Math.max(0, Math.ceil((endAt - now) / 1000))
}

export function pausedFromClock(
  startedAt: number | null,
  previousSeconds: number,
  now: number = Date.now(),
): number {
  if (startedAt === null) return previousSeconds
  return previousSeconds + Math.max(0, Math.floor((now - startedAt) / 1000))
}

export function readTimerSnapshot(subjectName?: string, storageKey = TIMER_STORAGE_KEY, activity?: ActivityScope): TimerSnapshot | null {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return null

    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object') return null
    const snapshot = value as Partial<TimerSnapshot>
    const validSeconds = (n: unknown, limit = 86400) =>
      typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= limit
    const validTimestamp = (n: unknown) =>
      n === null || (typeof n === 'number' && Number.isFinite(n) && n > 0)

    if (
      snapshot.version !== 1 ||
      (snapshot.subjectId != null && typeof snapshot.subjectId !== 'string') ||
      (snapshot.routineItemId != null && typeof snapshot.routineItemId !== 'string') ||
      (snapshot.routineDate != null && typeof snapshot.routineDate !== 'string') ||
      (activity && snapshot.subjectId !== undefined && (
        activity.subjectId !== snapshot.subjectId || activity.routineItemId !== snapshot.routineItemId
      )) ||
      typeof snapshot.subjectName !== 'string' ||
      !snapshot.subjectName.trim() ||
      (subjectName !== undefined && snapshot.subjectName !== subjectName) ||
      (snapshot.sessionClientId != null && typeof snapshot.sessionClientId !== 'string') ||
      !['focus', 'shortBreak', 'longBreak'].includes(snapshot.mode ?? '') ||
      !validSeconds(snapshot.focusDuration) ||
      snapshot.focusDuration === 0 ||
      !validSeconds(snapshot.duration) ||
      snapshot.duration === 0 ||
      !validSeconds(snapshot.timeRemaining) ||
      (snapshot.timeRemaining ?? 0) > (snapshot.duration ?? 0) ||
      !validSeconds(snapshot.pausedSeconds, 366 * 86400) ||
      !validSeconds(snapshot.pauseBaseSeconds, 366 * 86400) ||
      !validSeconds(snapshot.interruptionCount) ||
      !validSeconds(snapshot.completedFocusSessions) ||
      (snapshot.lastFocusSessionId != null && typeof snapshot.lastFocusSessionId !== 'string') ||
      (snapshot.isCompleted !== undefined && typeof snapshot.isCompleted !== 'boolean') ||
      (snapshot.lastCompletedSeconds != null && !validSeconds(snapshot.lastCompletedSeconds)) ||
      typeof snapshot.isStudying !== 'boolean' ||
      typeof snapshot.isPaused !== 'boolean' ||
      !validTimestamp(snapshot.timerEndAt) ||
      !validTimestamp(snapshot.pauseStartedAt) ||
      !validTimestamp(snapshot.sessionStartedAt) ||
      (snapshot.isStudying && snapshot.timerEndAt === null) ||
      (snapshot.isPaused && snapshot.pauseStartedAt === null) ||
      (snapshot.isStudying && snapshot.isPaused)
    ) {
      return null
    }
    return snapshot as TimerSnapshot
  } catch {
    // Storage may be unavailable in private browsing or restricted environments.
    return null
  }
}

export function writeTimerSnapshot(snapshot: TimerSnapshot, storageKey = TIMER_STORAGE_KEY): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(snapshot))
  } catch {
    // An unavailable storage API must never block the timer controls.
  }
}
