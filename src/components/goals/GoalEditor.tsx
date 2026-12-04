import { useRef, useState, type FormEvent } from 'react'
import type { AdvancedGoal, RoutineItem } from '../../storage/types'
import type { Subject } from '../../types'
import { useI18n } from '../../useI18n'
import { isCount, unitLabels, type CountUnit } from '../../utils/goalMeasures'
import { localDay, quickDue, type GoalDraft, type GoalView } from '../../utils/goalTracking'

export default function GoalEditor({
  view,
  activeGoals,
  subjects,
  routines,
  onSave,
  onClose,
}: {
  activeGoals: AdvancedGoal[]
  view?: GoalView
  subjects: Subject[]
  routines: RoutineItem[]
  onSave: (draft: GoalDraft) => void
  onClose: () => void
}) {
  const { tr } = useI18n()
  const goal = view?.goal
  const [title, setTitle] = useState(goal?.title ?? '')
  const originalDay = view?.date ? localDay(view.date) : ''
  const [day, setDay] = useState(originalDay)
  const [subjectId, setSubject] = useState(goal?.subjectId ?? '')
  const [routineItemId, setRoutine] = useState(goal?.routineItemId ?? '')
  const [kind, setKind] = useState<'none' | 'minutes' | CountUnit>(
    goal?.measure?.unit ?? (goal?.targetMinutes ? 'minutes' : 'none'),
  )
  const [total, setTotal] = useState(String(view?.total ?? ''))
  const [current, setCurrent] = useState(String(view?.current ?? ''))
  const [priority, setPriority] = useState<AdvancedGoal['priority']>(goal?.priority ?? 'medium')
  const saved = useRef(false)
  const scopeKey = (subject: string, routine = '') => JSON.stringify([subject, routine])
  const counted = kind !== 'none' && kind !== 'minutes'
  const normalizedTitle = title.trim().toLocaleLowerCase()
  const duplicate = activeGoals.some(
    (other) =>
      other.id !== goal?.id &&
      other.title.trim().toLocaleLowerCase() === normalizedTitle &&
      (other.subjectId ?? '') === subjectId &&
      (other.routineItemId ?? '') === routineItemId,
  )
  const valid =
    !duplicate &&
    title.trim() &&
    (kind === 'none' || (isCount(Number(total)) && Number(total) > 0)) &&
    (!counted || current === '' || isCount(Number(current)))
  function submit(e: FormEvent) {
    e.preventDefault()
    if (saved.current || !valid) return
    saved.current = true
    const same =
      kind === goal?.measure?.unit &&
      subjectId === (goal?.subjectId ?? '') &&
      routineItemId === (goal?.routineItemId ?? '')
    const preserve = same && current === String(view?.current ?? '')
    const baseline = preserve ? goal?.measure?.current : current === '' ? undefined : Number(current)
    onSave({
      title: title.trim(),
      subjectId: subjectId || undefined,
      routineItemId: routineItemId || undefined,
      priority,
      deadline: day === originalDay ? (goal?.deadline ?? null) : day || null,
      targetMinutes: kind === 'minutes' ? Number(total) : null,
      measure: counted
        ? {
            unit: kind,
            total: Number(total),
            current: baseline,
            asOf: preserve
              ? goal?.measure?.asOf
              : baseline === undefined
                ? undefined
                : new Date().toISOString(),
          }
        : undefined,
    })
  }
  return (
    <form className="goal-editor progress-form" onSubmit={submit}>
      <label>
        {tr('Goal name', 'ناوی ئامانج')}
        <input
          autoFocus
          maxLength={120}
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      {duplicate && (
        <small role="status">
          {tr(
            'An active goal with this name already exists here.',
            'ئامانجێکی چالاک بە هەمان ناو لێرە هەیە.',
          )}
        </small>
      )}
      <label>
        {tr('Deadline (optional)', 'کۆتا مۆڵەت (ئارەزوومەندانە)')}
        <input type="date" value={day} onChange={(e) => setDay(e.target.value)} />
      </label>
      <div className="goal-quick">
        {(['week', 'month'] as const).map((choice) => (
          <button type="button" key={choice} onClick={() => setDay(quickDue(choice))}>
            {choice === 'week'
              ? tr('In one week', 'دوای یەک هەفتە')
              : tr('In one month', 'دوای یەک مانگ')}
          </button>
        ))}
        {day && (
          <button type="button" onClick={() => setDay('')}>
            {tr('Clear date', 'سڕینەوەی بەروار')}
          </button>
        )}
      </div>
      <label>
        {tr('Link to an activity', 'بەستنەوە بە چالاکییەک')}
        <select
          aria-label={tr('Link to an activity', 'بەستنەوە بە چالاکییەک')}
          value={scopeKey(subjectId, routineItemId)}
          onChange={(e) => {
            const [subject, routine] = JSON.parse(e.target.value) as [string, string]
            setSubject(subject)
            setRoutine(routine)
            setCurrent('')
          }}
        >
          <option value={scopeKey('')}>{tr('Unlinked', 'بەستنەوە نییە')}</option>
          {subjects.map((s) => (
            <optgroup key={s.id} label={s.name}>
              <option value={scopeKey(s.id)}>{s.name}</option>
              {routines
                .filter((r) => r.subjectId === s.id)
                .map((r) => (
                  <option key={r.id} value={scopeKey(s.id, r.id)}>
                    {r.title}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <details className="goal-measure-choice" open={kind !== 'none' || undefined}><summary>{tr('Track an amount','پێوانەکردنی بڕ')}</summary>
      <label>
        {tr('Measure progress', 'پێوانەی پێشکەوتن')}
        <select
          aria-label={tr('Measure progress', 'پێوانەی پێشکەوتن')}
          value={kind}
          onChange={(e) => {
            setKind(e.target.value as typeof kind)
            setTotal('')
            setCurrent('')
          }}
        >
          <option value="none">{tr('Completion only', 'تەنها تەواوکردن')}</option>
          <option value="minutes">{tr('Focus minutes', 'خولەکەکانی سەرنج')}</option>
          {(Object.keys(unitLabels) as CountUnit[]).map((unit) => (
            <option key={unit} value={unit}>
              {tr(unitLabels[unit][0], unitLabels[unit][1])}
            </option>
          ))}
        </select>
      </label>
      {kind !== 'none' && (
        <div className="goal-numbers">
          <label>
            {tr('Total target', 'کۆی ئامانج')}
            <input
              required
              type="number"
              min="1"
              max="1000000"
              step="1"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
            />
          </label>
          {counted && (
            <label>
              {tr('Completed so far', 'تا ئێستا تەواوکراوە')}
              <input
                type="number"
                min="0"
                max="1000000"
                step="1"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </label>
          )}
        </div>
      )}
      </details>
      <details>
        <summary>{tr('Priority', 'گرنگی')}</summary>
        <select
          aria-label={tr('Goal priority', 'گرنگیی ئامانج')}
          value={priority}
          onChange={(e) => setPriority(e.target.value as typeof priority)}
        >
          <option value="low">{tr('Low', 'کەم')}</option>
          <option value="medium">{tr('Medium', 'مامناوەند')}</option>
          <option value="high">{tr('High', 'زۆر')}</option>
        </select>
      </details>
      <div className="goal-actions">
        <button className="cyber-btn" disabled={!valid}>
          {tr('Save goal', 'پاشەکەوتکردنی ئامانج')}
        </button>
        <button type="button" className="timer-v5-secondary" onClick={onClose}>
          {tr('Cancel', 'هەڵوەشاندنەوە')}
        </button>
      </div>
    </form>
  )
}
