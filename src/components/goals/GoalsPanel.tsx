import { useGoalClock } from '../../hooks/useGoalClock'
import { useState } from 'react'
import { useI18n } from '../../useI18n'
import type { Subject, StudySession } from '../../types'
import type { AdvancedGoal, RoutineItem, RoutineSessionContext } from '../../storage/types'
import type { ProgressEntry } from '../../utils/activityProgress'
import { byDeadline, goalView, localDay, type AddGoal, type GoalView } from '../../utils/goalTracking'
import { GoalDetails } from './GoalDetails'
import GoalEditor from './GoalEditor'

export default function GoalsPanel({
  goals,
  sessions,
  entries,
  subjects,
  routines,
  onAdd,
  onUpdate,
  onDelete,
  onStart,
}: {
  goals: AdvancedGoal[]
  sessions: StudySession[]
  entries: ProgressEntry[]
  subjects: Subject[]
  routines: RoutineItem[]
  onAdd: AddGoal
  onUpdate: (id: string, patch: Partial<AdvancedGoal>) => void
  onDelete: (id: string) => void
  onStart: (id?: string, minutes?: number, context?: RoutineSessionContext) => void
}) {
  const { tr } = useI18n()
  const now = useGoalClock()
  const [editor, setEditor] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [deleteId, setDelete] = useState<string | null>(null)
  const views = goals.map((goal) => goalView(goal, sessions, entries, now)).sort(byDeadline)
  const subjectOf = (goal: AdvancedGoal) => subjects.find((s) => s.id === goal.subjectId)
  const routineOf = (goal: AdvancedGoal) =>
    routines.find((r) => r.id === goal.routineItemId && r.subjectId === goal.subjectId)
  const filtered = views.filter(
    ({ goal }) =>
      (!filter || goal.subjectId === filter) &&
      [goal.title, subjectOf(goal)?.name, routineOf(goal)?.title].some((text) =>
        text?.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
      ),
  )
  const active = filtered.filter((v) => !v.complete)
  const completed = filtered.filter((v) => v.complete)
  const editing = views.find((v) => v.goal.id === editor)
  function card(v: GoalView) {
    const g = v.goal,
      subject = subjectOf(g),
      routine = routineOf(g)
    return (
      <article key={g.id} className="goal-row">
        <div className="goal-row-heading">
          <h3 dir="auto">{g.title}</h3>
          <small>{[subject?.name, routine?.title].filter(Boolean).join(' / ')}</small>
        </div>
        <GoalDetails view={v} />
        <div className="goal-actions">
          {!v.complete && subject && (!g.routineItemId || routine) && (
            <button
              type="button"
              onClick={() =>
                onStart(
                  subject.id,
                  routine?.targetMinutes,
                  routine && { itemId: routine.id, routineDate: localDay(new Date()) },
                )
              }
            >
              {tr('Open activity', 'کردنەوەی چالاکی')}
            </button>
          )}
          <details className="goal-options"><summary>{tr('Manage goal','ڕێکخستنی ئامانج')}</summary><div>
          <button type="button" onClick={() => setEditor(g.id)}>
            {tr('Edit', 'دەستکاری')}
          </button>
          {(!v.complete || g.status === 'completed') && (
            <button
              type="button"
              onClick={() =>
                onUpdate(g.id, { status: g.status === 'completed' ? 'active' : 'completed' })
              }
            >
              {g.status === 'completed' ? tr('Reopen', 'کردنەوە') : tr('Complete', 'تەواوکردن')}
            </button>
          )}
          <button
            type="button"
            onBlur={() => setDelete(null)}
            onClick={() => (deleteId === g.id ? onDelete(g.id) : setDelete(g.id))}
          >
            {deleteId === g.id
              ? tr('Confirm delete', 'سڕینەوە پشتڕاست بکەرەوە')
              : tr('Delete', 'سڕینەوە')}
          </button>
          </div></details>
        </div>
      </article>
    )
  }
  return (
    <section className="glass-panel goal-manager" aria-label={tr('Goals', 'ئامانجەکان')}>
      <header className="goal-row-heading">
        <h2>{tr('Goals', 'ئامانجەکان')}</h2>
        {editor === null && (
          <button className="cyber-btn" onClick={() => setEditor('new')}>
            {tr('Add goal', 'زیادکردنی ئامانج')}
          </button>
        )}
      </header>
      {editor !== null ? (
        <GoalEditor
          key={editor}
          view={editing}
          activeGoals={views.filter((v) => !v.complete).map((v) => v.goal)}
          subjects={subjects}
          routines={routines}
          onClose={() => setEditor(null)}
          onSave={(draft) => {
            if (editing) onUpdate(editing.goal.id, draft)
            else
              onAdd(draft.title, draft.targetMinutes, draft.deadline, draft.priority, draft.subjectId, {
                routineItemId: draft.routineItemId,
                measure: draft.measure,
              })
            setEditor(null)
          }}
        />
      ) : (
        <>
          {goals.length > 0 && (
            <div className="goal-filters">
              <input
                type="search"
                aria-label={tr('Find a goal', 'گەڕان بۆ ئامانج')}
                placeholder={tr('Search goals or activities', 'گەڕان بۆ ئامانج یان چالاکی')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <select
                aria-label={tr('Filter by subject', 'پاڵاوتن بەپێی بابەت')}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="">{tr('All subjects', 'هەموو بابەتەکان')}</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {active.length ? (
            active.map(card)
          ) : (
            <p>{tr('No active goals here.', 'لێرە ئامانجی چالاک نییە.')}</p>
          )}
          {completed.length > 0 && (
            <details className="goal-archive">
              <summary>
                {tr('Completed goals', 'ئامانجە تەواوکراوەکان')} ({completed.length})
              </summary>
              {completed.map(card)}
            </details>
          )}
        </>
      )}
    </section>
  )
}
