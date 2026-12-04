import { useGoalClock } from '../hooks/useGoalClock'
import { GoalDetails } from '../components/goals/GoalDetails'
import { byDeadline, goalView } from '../utils/goalTracking'
import type { AdvancedGoal } from '../storage/types'
import { progressHistory, sameActivity, type ProgressEntry } from '../utils/activityProgress'
import { createClientId } from '../utils/clientId'
import { useCallback, useRef, useState } from 'react'
import { Plus, Clock3, ArrowUpRight, Check, Headphones, BrainCircuit } from 'lucide-react'
import ActivityPicker from '../components/timer/ActivityPicker'
import Timer from '../components/timer/Timer'
import type { Subject, StudySession, Subtask } from '../types'
import type { RoutineItem, RoutineSessionContext } from '../storage/types'
import { useI18n } from '../useI18n'
import { supabase } from '../api/supabaseClient'
import { ambientAudio, type AmbientSoundType } from '../utils/ambientAudio'
import { getRoutineItemsForDate, getRoutineMinutesForDate, toRoutineDateKey } from '../utils/routine'
import { getFocusSummary } from '../utils/focusSummary'
interface FocusPageProps {
  onActivityChange: (active: boolean) => void
  advancedGoals: AdvancedGoal[]
  onGoals: () => void
  progressEntries: ProgressEntry[]
  onSaveProgress: (entry: ProgressEntry) => void
  routineItems: RoutineItem[]
  onStartRoutine: (id?: string, minutes?: number, context?: RoutineSessionContext) => void
  onManage: () => void
  onAdvisor: () => void
  userId?: string | null
  activeSubject:
    | Subject
    | undefined
  subjects?: Subject[]
  sessions?: StudySession[]
  weeklyGoal?: number
  shortBreak: number
  longBreak: number
  sessionsBeforeLongBreak: number
  autoStartBreak: boolean
  soundEnabled: boolean
  soundVolume: number
  notificationsEnabled: boolean
  initialFocusMinutes?: number
  routineContext?: RoutineSessionContext
  onAddSession: (
    session: StudySession,
  ) => void
  onAddSubjectRequest?: () => void
}


export default function FocusPage({ advancedGoals, onGoals, progressEntries, onSaveProgress, userId, activeSubject, subjects = [], sessions = [], routineItems, onStartRoutine, onManage, onAdvisor, shortBreak, longBreak, sessionsBeforeLongBreak, autoStartBreak, soundEnabled, soundVolume, notificationsEnabled, onActivityChange, initialFocusMinutes, routineContext, onAddSession, onAddSubjectRequest }: FocusPageProps) {
  const { t, tr } = useI18n()
  const now = useGoalClock()
  const [timerBusy, setTimerBusy] = useState(false)
  const persistenceKey = `focus.activeTimer.v1:${userId ?? "local"}`
  const targetSubject = activeSubject ?? subjects[0]
  const [boundSubject, setBoundSubject] = useState<Subject | undefined>()
  const sessionSubject = boundSubject ?? targetSubject
  const handleActivity = useCallback((active: boolean) => {
    setTimerBusy(active)
    onActivityChange(active)
    setBoundSubject(previous => active ? (previous ?? targetSubject) : undefined)
  }, [targetSubject, onActivityChange])
  const activities = routineItems.filter(item => item.subjectId === sessionSubject?.id && (item.enabled || item.id === routineContext?.itemId))
  const selectedRoutine = activities.find(item => item.id === routineContext?.itemId)
  const activity = { subjectId: sessionSubject?.id ?? '', routineItemId: selectedRoutine?.id }
  const today = toRoutineDateKey(new Date())
  const goals = advancedGoals.map(goal => goalView(goal, sessions, progressEntries, now)).filter(v => !v.complete).sort(byDeadline)
  const linked = goals.filter(({goal}) => goal.subjectId === activity.subjectId && goal.routineItemId === activity.routineItemId)
  const featured = linked[0]
  const upcoming = goals.filter(v => v !== featured).slice(0, 3)
  const lastPlace = progressEntries.reduce<ProgressEntry | undefined>((latest, entry) => {
    if (latest && latest.createdAt >= entry.createdAt) return latest
    if (!subjects.some(s => s.id === entry.subjectId) ||
        (entry.routineItemId && !routineItems.some(r => r.enabled && r.id === entry.routineItemId && r.subjectId === entry.subjectId))) return latest
    return entry
  }, undefined)
  const lastRoutine = lastPlace && routineItems.find(item => item.id === lastPlace.routineItemId && item.subjectId === lastPlace.subjectId)
  const recentSession = sessions.filter(session => sameActivity(session, activity) && toRoutineDateKey(session.completedAt) === today)
    .sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime())[0]
  const [drafts, setDrafts] = useState<Record<string, {notes: string; tasks: Subtask[]; step: string}>>({})
  const draftKey = JSON.stringify([activity.subjectId, activity.routineItemId])
  const draft = drafts[draftKey] ?? {notes:'',tasks:[],step:''}
  const {notes:sessionNotes,tasks:subtasks,step} = draft
  const changeDraft = (patch: Partial<typeof draft>) => setDrafts(previous => ({
    ...previous,[draftKey]:{...(previous[draftKey] ?? draft),...patch},
  }))
  const setSessionNotes = (notes: string) => changeDraft({notes})
  const setSubtasks = (update: (items: Subtask[]) => Subtask[]) => changeDraft({tasks:update(subtasks)})
  const setStep = (value: string) => changeDraft({step:value})
  const [ambient, setAmbient] = useState<AmbientSoundType>('off')
  const summary = getFocusSummary(sessions)
  const routine = getRoutineItemsForDate(routineItems, now)
  const resetIntent = () => changeDraft({notes:'',tasks:[],step:''})
  const pushJobQueue = useRef<Promise<unknown>>(Promise.resolve())

  function queueTimerJob(run: () => Promise<unknown>) {
    pushJobQueue.current = pushJobQueue.current.then(run).catch((error: unknown) => {
      console.warn('[FOCUS] Background completion unavailable:', error)
    })
  }

  function changeTimerJob(sessionClientId: string, values: Record<string, unknown>) {
    const client = supabase
    if (!client || !userId) return
    queueTimerJob(async () => {
      const { error } = await client
        .from('focus_timer_jobs')
        .update(values)
        .eq('user_id', userId)
        .eq('session_client_id', sessionClientId)
      if (error) throw error
    })
  }

  function scheduleTimerJob(startedAt: Date, sessionClientId: string, seconds: number, endAt: number) {
    const client = supabase
    if (!client || !userId || !sessionSubject) return
    const subjectId = sessionSubject.id
    const subjectName = sessionSubject.name
    queueTimerJob(async () => {
      const { error } = await client.from('focus_timer_jobs').upsert({
        user_id: userId,
        session_client_id: sessionClientId,
        subject_client_id: subjectId,
        subject_name: subjectName,
        duration_seconds: seconds,
        started_at: startedAt.toISOString(),
        due_at: new Date(endAt).toISOString(),
        status: 'active',
      }, { onConflict: 'user_id,session_client_id' })
      if (error) throw error
    })
  }


  return <div className="calm-focus">
    <header className="calm-page-heading"><h1>{tr('Focus', 'سەرنج')}</h1><span className="today-total"><Clock3 size={16}/>{tr(`${summary.todayMinutes} min today`, `${summary.todayMinutes} خولەک ئەمڕۆ`)}</span></header>
    <div className="calm-focus-grid">
      <section className="calm-timer-card">
        {sessionSubject && <ActivityPicker subjects={subjects} routines={routineItems} entries={progressEntries} subject={sessionSubject} routine={selectedRoutine}
          disabled={timerBusy} onCreate={() => onAddSubjectRequest?.()} onChoose={(id,item) => {
            onStartRoutine(id,item?.targetMinutes,item ? {itemId:item.id,routineDate:today} : undefined)
          }}/>}
        {sessionSubject ? <div className="calm-timer-body">
            <Timer
              key={JSON.stringify([activity.subjectId, activity.routineItemId])}
              progress={{ activity, activityName: selectedRoutine?.title ?? sessionSubject.name,
                history: progressHistory(progressEntries, activity), onSave: onSaveProgress,
                units: [...new Set(linked.flatMap(({goal}) => goal.measure ? [goal.measure.unit] : []))],
                goalSummary: featured && <div className="timer-goal"><strong dir="auto">{featured.goal.title}</strong><GoalDetails view={featured} showNext={false}/>{!upcoming.length && <button className="progress-link" disabled={timerBusy} onClick={onGoals}>{tr('Manage goals','ڕێکخستنی ئامانجەکان')}</button>}</div> }}
              recentSessionId={recentSession?.id}
              routineDate={selectedRoutine ? routineContext?.routineDate : undefined}
              persistenceKey={persistenceKey}
              subjectName={
                sessionSubject?.name ||
                t(
                  'selectSubject',
                )
              }
              subjectColor={
                sessionSubject?.color ||
                '#8b5cf6'
              }
              shortBreakMinutes={
                shortBreak
              }
              longBreakMinutes={
                longBreak
              }
              sessionsBeforeLongBreak={
                sessionsBeforeLongBreak
              }
              autoStartBreak={
                autoStartBreak
              }
              soundEnabled={
                soundEnabled
              }
              soundVolume={
                soundVolume
              }
              notificationsEnabled={
                notificationsEnabled
              }
              initialFocusMinutes={
                initialFocusMinutes
              }
              onComplete={() =>
                ambientAudio.stop()
              }
              onActivityChange={handleActivity}
              onSessionStart={scheduleTimerJob}
              onSessionPause={(id, paused, interruptions) =>
                changeTimerJob(id, { status: 'paused', total_paused_seconds: paused, interruptions })
              }
              onSessionResume={(id, endAt, paused) =>
                changeTimerJob(id, { status: 'active', due_at: new Date(endAt).toISOString(), total_paused_seconds: paused })
              }
              onSessionCancel={(id) => changeTimerJob(id, { status: 'cancelled' })}
              onSessionCompleted={(id) => changeTimerJob(id, { status: 'completed', completed_at: new Date().toISOString() })}
              onSessionEnd={(
                duration,
                actualDuration,
                completed,
                interruptions,
                totalPausedSeconds,
                startedAt,
                sessionClientId,
                completedAt,
              ) => {
                ambientAudio.stop()

                if (
                  !sessionSubject
                ) {
                  console.warn(
                    '[FocusPage] Cannot save session: No subjects exist.',
                  )
                  return
                }

                onAddSession({
                  id: sessionClientId,
                  subjectId:
                    sessionSubject.id,
                  subjectName:
                    sessionSubject.name,
                  subjectColor:
                    sessionSubject.color,
                  duration,
                  actualDuration,
                  startedAt,
                  completedAt: completedAt ?? new Date(),
                  completed,
                  interruptions,
                  totalPausedSeconds,
                  notes:
                    sessionNotes.trim() ||
                    undefined,
                  subtasks:
                    subtasks.length >
                    0
                      ? subtasks
                      : undefined,
                  routineItemId:
                    selectedRoutine?.id,
                  routineDate:
                    selectedRoutine ? toRoutineDateKey(startedAt) : undefined,
                })

                resetIntent()
              }}
            />
        </div> : <div className="calm-empty-timer"><div className="calm-empty-ring"><strong>25:00</strong><span>{tr('Room for your next idea', 'شوێنێک بۆ بیرۆکەی داهاتووت')}</span></div><button className="cyber-btn" onClick={onAddSubjectRequest}><Plus size={18}/>{tr('Add your first subject', 'یەکەم بابەتت زیاد بکە')}</button></div>}
        <details className="calm-session-options"><summary><Headphones size={16}/>{tr('Sound & notes', 'دەنگ و تێبینی')}</summary><label>{tr('Background sound', 'دەنگی پاشبنەما')}<select value={ambient} onChange={e => { const value = e.target.value as AmbientSoundType; setAmbient(value); if(value === 'off') ambientAudio.stop(); else ambientAudio.play(value, soundVolume / 100) }}><option value="off">{tr('Off','کوژاوە')}</option><option value="brown">{tr('Brown noise','دەنگی براون')}</option><option value="pink">{tr('Pink noise','دەنگی پینک')}</option><option value="white">{tr('White noise','دەنگی سپی')}</option><option value="binaural">{tr('Alpha','ئەلفا')}</option></select></label><label>{tr('Session note', 'تێبینی سێشن')}<textarea aria-label={tr('Session note', 'تێبینی سێشن')} rows={2} value={sessionNotes} onChange={e => setSessionNotes(e.target.value)} maxLength={1000}/></label><div className="calm-checklist">{subtasks.map(task => <label key={task.id}><input type="checkbox" checked={task.completed} onChange={e => setSubtasks(items => items.map(item => item.id === task.id ? {...item, completed: e.target.checked} : item))}/>{task.text}<button onClick={() => setSubtasks(items => items.filter(item => item.id !== task.id))} aria-label={tr('Remove step','لابردنی هەنگاو')}>×</button></label>)}<form onSubmit={e => { e.preventDefault(); if(step.trim()) {setSubtasks(items => [...items,{id:createClientId(),text:step.trim(),completed:false}]);setStep('')} }}><input aria-label={tr('Add a step','زیادکردنی هەنگاو')} placeholder={tr('Add a step','زیادکردنی هەنگاو')} value={step} onChange={e => setStep(e.target.value)} maxLength={160}/><button disabled={!step.trim()}>{tr('Add','زیادکردن')}</button></form></div></details>
      </section>
      <aside className="calm-focus-aside">
        {lastPlace && !sameActivity(lastPlace, activity) && <button className="last-activity" disabled={timerBusy}
          onClick={() => onStartRoutine(lastPlace.subjectId, lastRoutine?.targetMinutes, lastRoutine && {itemId:lastRoutine.id,routineDate:today})}>
          <span><small>{tr('Resume activity','بەردەوام بە لە چالاکی')}</small><strong dir="auto">{lastRoutine?.title ?? subjects.find(s => s.id === lastPlace.subjectId)?.name}</strong></span><ArrowUpRight size={19}/>
        </button>}
        {(!featured || upcoming.length > 0) && <section className="calm-plan goal-overview" aria-label={tr('Active goals','ئامانجە چالاکەکان')}>
          <div className="goal-row-heading"><h2>{tr('Active goals','ئامانجە چالاکەکان')}</h2><button className="progress-link" disabled={timerBusy} onClick={onGoals}>{tr('Manage goals','ڕێکخستنی ئامانجەکان')}</button></div>
          {upcoming.map(view => {
            const subject = subjects.find(item => item.id === view.goal.subjectId)
            const routine = routineItems.find(item => item.id === view.goal.routineItemId && item.subjectId === subject?.id && item.enabled)
            return <article className="goal-row" key={view.goal.id}>
            <h3 dir="auto">{view.goal.title}</h3><GoalDetails view={view}/>
            {subject && (!view.goal.routineItemId || routine) && <button className="progress-link" disabled={timerBusy}
              onClick={() => onStartRoutine(subject.id, routine?.targetMinutes, routine && {itemId: routine.id, routineDate: today})}>{tr('Open activity','کردنەوەی چالاکی')}</button>}
          </article>})}
          {!upcoming.length && <small>{tr('No active goals yet.', 'هێشتا ئامانجی چالاک نییە.')}</small>}
        </section>}
        <section className="calm-plan"><div className="calm-between"><h2>{tr('Today’s routine', 'ڕوتینی ئەمڕۆ')}</h2><button onClick={onManage} aria-label={tr('Manage study plan','ڕێکخستنی پلانی خوێندن')}><ArrowUpRight size={19}/></button></div>{routine.length ? routine.map(item => {const done = getRoutineMinutesForDate(item, sessions, new Date()) >= item.targetMinutes; return <button className="calm-routine" key={item.id} disabled={timerBusy || !subjects.some(s => s.id === item.subjectId)} onClick={() => onStartRoutine(item.subjectId, item.targetMinutes, { itemId: item.id, routineDate: toRoutineDateKey(new Date()) })}><span className={done ? 'routine-check done' : 'routine-check'}>{done && <Check size={14}/>}</span><span><strong>{item.title}</strong><small>{item.mode === 'fixed' ? tr('Fixed','جێگیر') : tr('Rotation','خولانەوە')}</small></span><span>{item.targetMinutes}m</span></button>}) : <><p>{tr('No activities scheduled today.', 'هیچ چالاکییەک بۆ ئەمڕۆ دیاری نەکراوە.')}</p></>}</section>
        <button type="button" className="calm-advisor-link" onClick={onAdvisor} disabled={timerBusy}>
          <BrainCircuit size={19} aria-hidden="true" />
          <span>{tr('Ask AI Advisor', 'پرسیار لە ڕاوێژکاری زیرەک بکە')}</span>
          <ArrowUpRight size={17} aria-hidden="true" />
        </button>
      </aside>
    </div>
  </div>
}
