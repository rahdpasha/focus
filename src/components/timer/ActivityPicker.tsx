import { useMemo, useState } from 'react'
import { BookOpen, Check, ChevronDown, Plus, Search } from 'lucide-react'
import type { Subject } from '../../types'
import type { RoutineItem } from '../../storage/types'
import type { ProgressEntry } from '../../utils/activityProgress'
import { useI18n } from '../../useI18n'
import Modal from '../layout/Modal'

interface Props {
  subjects: Subject[]
  routines: RoutineItem[]
  entries: ProgressEntry[]
  subject?: Subject
  routine?: RoutineItem
  disabled: boolean
  onChoose: (subjectId: string, routine?: RoutineItem) => void
  onCreate: () => void
}

export default function ActivityPicker({ subjects, routines, entries, subject, routine, disabled, onChoose, onCreate }: Props) {
  const { tr } = useI18n()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const key = (id: string, routineId?: string) => JSON.stringify([id, routineId ?? null])
  const choices = useMemo(() => {
    const latest = new Map<string, ProgressEntry>()
    for (const entry of entries) {
      const id = key(entry.subjectId, entry.routineItemId)
      const previous = latest.get(id)
      if (!previous || entry.createdAt > previous.createdAt) latest.set(id, entry)
    }
    return subjects.flatMap(s => {
      const items: Array<RoutineItem | undefined> = [undefined, ...routines.filter(r => r.subjectId === s.id && (r.enabled || r.id === routine?.id))]
      return items.map(item => ({
        id: key(s.id, item?.id), subject: s, item, saved: latest.get(key(s.id, item?.id)),
      }))
    }).sort((a, b) => (b.saved?.createdAt ?? '').localeCompare(a.saved?.createdAt ?? ''))
  }, [subjects, routines, entries, routine?.id])
  const query = search.trim().toLocaleLowerCase()
  const filtered = choices.filter(({subject: s, item}) =>
    [s.name, item?.title].some(label => label?.toLocaleLowerCase().includes(query)))
  return <>
    <button type="button" className="activity-picker-trigger" aria-haspopup="dialog" aria-expanded={open}
      aria-label={tr('Choose activity','چالاکی هەڵبژێرە')} disabled={disabled}
      onClick={() => {setSearch('');setOpen(true)}}>
      <span className="activity-symbol"><BookOpen size={21}/></span>
      <span><small>{routine ? subject?.name : tr('Activity','چالاکی')}</small><strong dir="auto">{routine?.title ?? subject?.name ?? tr('Choose an activity','چالاکییەک هەڵبژێرە')}</strong></span>
      <ChevronDown size={18}/>
    </button>
    {open && <Modal title={tr('Choose activity','چالاکی هەڵبژێرە')} onClose={() => setOpen(false)}>
      <div className="activity-picker">
        <label className="activity-search"><Search size={18}/><input type="search" dir="auto"
          aria-label={tr('Search activities','گەڕان بۆ چالاکی')} placeholder={tr('Search subjects or activities','گەڕان بۆ بابەت یان چالاکی')}
          value={search} onChange={e => setSearch(e.target.value)}/></label>
        <ul>{filtered.map(({id, subject: s, item, saved}) => <li key={id}>
          <button type="button" aria-pressed={id === key(subject?.id ?? '', routine?.id)}
            onClick={() => {onChoose(s.id,item);setOpen(false)}}>
            <span className="activity-dot" style={{backgroundColor:s.color}}/>
            <span><strong dir="auto">{item?.title ?? s.name}</strong>
              {item && <small dir="auto">{s.name}</small>}
              {saved?.nextStep && <small className="activity-preview">{tr('Next','دواتر')} · <bdi>{saved.nextStep}</bdi></small>}
            </span>
            {id === key(subject?.id ?? '',routine?.id) && <Check size={18}/>}
          </button></li>)}</ul>
        {!filtered.length && <p role="status">{tr('No matching activities.','هیچ چالاکییەک نەدۆزرایەوە.')}</p>}
        <button type="button" className="progress-link" onClick={() => {setOpen(false);onCreate()}}><Plus size={17}/>{tr('Add subject','زیادکردنی بابەت')}</button>
      </div>
    </Modal>}
  </>
}
