import { useState } from 'react'
import type { Subject } from '../../types'
import { useI18n } from '../../useI18n'
import { getNextSubjectColor, normalizeSubjectName, subjectNameExists, SUBJECT_COLORS } from '../../utils/subjectManager'

export default function SubjectForm({subjects, onSave}: {
  subjects: Subject[]
  onSave: (name: string, color: string) => void
}) {
  const { t, tr } = useI18n()
  const [name,setName] = useState('')
  const [color,setColor] = useState(getNextSubjectColor(subjects))
  const clean = normalizeSubjectName(name)
  const duplicate = subjectNameExists(subjects,clean)
  return <form className="calm-subject-form" onSubmit={event => {
    event.preventDefault()
    if (clean && !duplicate) onSave(clean,color)
  }}>
    <label>{t('subjectName')}<input autoFocus required dir="auto" maxLength={80}
      value={name} onChange={e => setName(e.target.value)} aria-invalid={duplicate}/></label>
    {duplicate && <small role="status">{tr('You already have a subject with this name.', 'بابەتێکت بە هەمان ناو هەیە.')}</small>}
    <details><summary>{t('color')}</summary><div className="subject-color-grid">
      {SUBJECT_COLORS.map(value => <button type="button" key={value} aria-label={value}
        aria-pressed={color === value} style={{backgroundColor:value}} onClick={() => setColor(value)}/>)}
    </div></details>
    <button className="cyber-btn" disabled={!clean || duplicate}>{t('addSubject')}</button>
  </form>
}
