import { isCount, unitLabels, type CountUnit, type Counts } from '../../utils/goalMeasures'
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Bookmark, CircleCheck, History, Pencil } from 'lucide-react'
import Modal from '../layout/Modal'
import { useI18n } from '../../useI18n'
import { createClientId } from '../../utils/clientId'
import { calendarDayOffset, type ActivityScope, type ProgressEntry, type ProgressFields } from '../../utils/activityProgress'

export interface ActivityProgressProps {
  activity: ActivityScope
  activityName: string
  units: CountUnit[]
  goalSummary?: ReactNode
  history: ProgressEntry[]
  onSave: (entry: ProgressEntry) => void
}

type View = { kind: 'history' } | { kind: 'form'; id: string; editing?: ProgressEntry; fromHistory?: boolean }

export default function ActivityProgress({
  activity, activityName, history, units, goalSummary, onSave, onFinish, children,
}: ActivityProgressProps & { onFinish: () => string | undefined; children: ReactNode }) {
  const { tr, language } = useI18n()
  const [view, setView] = useState<View | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [fields, setFields] = useState<ProgressFields>({ stoppedAt: '', nextStep: '', note: '' })
  const [counts, setCounts] = useState<Counts>({})
  const formUnits = [...new Set([...units, ...Object.keys(counts) as CountUnit[]])]
  const hasCount = Object.values(counts).some(isCount)
  const submitted = useRef(false)
  const latest = history[0]
  const title = tr('Continue Where You Left Off', 'لەو شوێنەوە بەردەوام بە کە وەستایت')
  const done = tr('Done for Today', 'بۆ ئەمڕۆ تەواوم کرد')
  const historyTitle = tr('Progress history', 'مێژووی پێشکەوتن')
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(language === 'ku' ? 'ckb-IQ' : 'en', {
    dateStyle: 'medium', timeStyle: 'short',
  }), [language])

  function openForm(entry?: ProgressEntry, fromHistory = false) {
    submitted.current = false
    setFields({ stoppedAt: entry?.stoppedAt ?? '', nextStep: entry?.nextStep ?? '', note: entry?.note ?? '' })
    setCounts(entry?.counts ?? {})
    setAnnouncement('')
    setView({ kind: 'form', id: entry?.id ?? createClientId(), editing: entry, fromHistory })
  }

  function closeForm() {
    setView(view?.kind === 'form' && view.fromHistory ? { kind: 'history' } : null)
  }

  function save(event: FormEvent) {
    event.preventDefault()
    if (submitted.current || view?.kind !== 'form') return
    const stoppedAt = fields.stoppedAt.trim()
    const nextStep = fields.nextStep.trim()
    if (!stoppedAt && !nextStep && !hasCount) return
    submitted.current = true
    const entry = view.editing ?? {
      ...activity, id: view.id, createdAt: new Date().toISOString(), sessionId: onFinish(),
    }
    onSave({ ...entry, stoppedAt, nextStep, note: fields.note.trim(), counts: hasCount ? counts : undefined })
    setAnnouncement(tr('Progress saved', 'پێشکەوتن پاشەکەوت کرا'))
    closeForm()
  }

  function relativeDate(value: string) {
    const date = new Date(value)
    const days = calendarDayOffset(date, new Date())
    if (days === 0) return tr('Today', 'ئەمڕۆ')
    if (days === 1) return tr('Yesterday', 'دوێنێ')
    return dateFormat.format(date)
  }

  function location(entry: ProgressEntry) {
    return <dl className="progress-location">
      {entry.stoppedAt && <div><dt>{tr('Last completed', 'دوا بەشی تەواوکراو')}</dt><dd dir="auto">{entry.stoppedAt}</dd></div>}
      {Object.entries(entry.counts ?? {}).map(([key, value]) => <div key={key}><dt>{tr(unitLabels[key as CountUnit][0], unitLabels[key as CountUnit][1])}</dt><dd>{value}</dd></div>)}
      {entry.nextStep && <div><dt>{tr('Next', 'دواتر')}</dt><dd dir="auto">{entry.nextStep}</dd></div>}
      {entry.note && <div><dt>{tr('Note', 'تێبینی')}</dt><dd dir="auto">{entry.note}</dd></div>}
    </dl>
  }

  return <>
    {latest && <section className="activity-resume" aria-label={title}>
      <header><Bookmark size={16} aria-hidden="true"/><h2>{title}</h2>
        <button type="button" aria-label={tr('Edit stopping point', 'دەستکاریی شوێنی وەستان')} onClick={() => openForm(latest)}><Pencil size={16}/></button>
      </header>
      <small>{tr('Last saved', 'دوا پاشەکەوتکردن')} · <time dateTime={latest.createdAt} title={dateFormat.format(new Date(latest.createdAt))}>{relativeDate(latest.createdAt)}</time></small>
      <p className="resume-preview">{latest.nextStep && <strong>{tr('Next','دواتر')} · </strong>}<bdi>{latest.nextStep || latest.stoppedAt ||
        Object.entries(latest.counts ?? {}).map(([unit, count]) => tr(`${count} ${unitLabels[unit as CountUnit][0].toLowerCase()}`, `${count} ${unitLabels[unit as CountUnit][1]}`)).join(' · ')}</bdi></p>
      {latest.nextStep && <span className="sr-only">{tr('Continue next time','جاری داهاتوو لێرەوە دەست پێ بکە')}</span>}
      <button type="button" className="progress-link" onClick={() => setView({ kind: 'history' })}><History size={14}/>{historyTitle}</button>
    </section>}
    {children}
    <div className="progress-finish">
      <button type="button" className="timer-v5-secondary" onClick={() => openForm()}><CircleCheck size={16}/>{done}</button>
      <small role="status">{announcement}</small>
    </div>
    {goalSummary}
    {view?.kind === 'history' && <Modal title={historyTitle} onClose={() => setView(null)}>
      <p className="progress-activity" dir="auto">{activityName}</p>
      <ol className="progress-history">{history.map(entry => <li key={entry.id}>
        <div><time dateTime={entry.createdAt}>{dateFormat.format(new Date(entry.createdAt))}</time>
          <button type="button" className="progress-link" onClick={() => openForm(entry, true)}>{tr('Edit', 'دەستکاری')}</button>
        </div>{location(entry)}
      </li>)}</ol>
    </Modal>}
    {view?.kind === 'form' && <Modal title={tr('Where did you stop?', 'لە کوێ وەستایت؟')} onClose={closeForm}>
      <form className="progress-form" onSubmit={save}>
        <p className="progress-activity" dir="auto">{activityName}</p>
        <label>{tr('Stopped at', 'شوێنی وەستان')}<input dir="auto" autoFocus maxLength={300} placeholder={tr('Chapter, lesson, or timestamp', 'بەش، وانە یان کاتی ڤیدیۆ')} value={fields.stoppedAt} onChange={e => setFields({ ...fields, stoppedAt: e.target.value })}/></label>
        <label>{tr('Continue next time', 'جاری داهاتوو لێرەوە دەست پێ بکە')}<input dir="auto" maxLength={300} value={fields.nextStep} onChange={e => setFields({ ...fields, nextStep: e.target.value })}/></label>
        {formUnits.length > 0 && <small>{tr('You can enter a completed count as your stopping point.', 'دەتوانیت ژمارەی تەواوکراو وەک شوێنی وەستان بنووسیت.')}</small>}
        {formUnits.map(unit => {
          const label = tr(unitLabels[unit][0], unitLabels[unit][1])
          return <label key={unit}>{tr(`${label} completed so far`, `${label} کە تا ئێستا تەواوت کردووە`)}
            <input type="number" min="0" max="1000000" step="1" placeholder={tr('Optional','ئارەزوومەندانە')}
              value={counts[unit] ?? ''} onChange={e => {
                const value = e.target.valueAsNumber
                setCounts(previous => {
                  const next = { ...previous }
                  if (isCount(value)) next[unit] = value
                  else delete next[unit]
                  return next
                })
              }}/>
          </label>
        })}
        <details open={view.editing?.note ? true : undefined}><summary>{tr('Optional note', 'تێبینیی ئارەزوومەندانە')}</summary>
          <textarea dir="auto" aria-label={tr('Note', 'تێبینی')} rows={2} maxLength={1000} value={fields.note} onChange={e => setFields({ ...fields, note: e.target.value })}/>
        </details>
        <div className="progress-form-actions"><button className="cyber-btn" disabled={!fields.stoppedAt.trim() && !fields.nextStep.trim() && !hasCount}>{view.editing ? tr('Save changes', 'گۆڕانکارییەکان پاشەکەوت بکە') : tr('Save & finish', 'پاشەکەوت بکە و تەواوی بکە')}</button>
          <button type="button" className="timer-v5-secondary" onClick={closeForm}>{tr('Cancel', 'هەڵوەشاندنەوە')}</button>
          {!view.editing && <button type="button" className="progress-link" onClick={() => {
            if (submitted.current) return
            submitted.current = true
            onFinish()
            setView(null)
          }}>{tr('Finish without saving progress', 'بەبێ پاشەکەوتکردنی پێشکەوتن تەواوی بکە')}</button>}
        </div>
      </form>
    </Modal>}
  </>
}
