import { Plus } from 'lucide-react'
import {
  type CSSProperties,
} from 'react'
import type {
  Subject,
  StudySession,
} from '../types'
import type {
  AdvancedGoal,
  RoutineItem,
} from '../storage/types'
import GoalsPanel from '../components/goals/GoalsPanel'
import type { AddGoal } from '../utils/goalTracking'
import type { ProgressEntry } from '../utils/activityProgress'
import type { RoutineSessionContext } from '../storage/types'
import { useI18n } from '../useI18n'
import { localizeUiText } from '../utils/localizeUiText'
import { getStudyPlan } from '../utils/studyPlan'
import PageContainer from './PageContainer'
import PageHeader from '../components/layout/PageHeader'

interface StudyPlanPageProps {
  sessions: StudySession[]
  subjects: Subject[]
  weeklyGoal: number
  dailyGoal: number
  progressEntries: ProgressEntry[]
  advancedGoals: AdvancedGoal[]
  routineItems: RoutineItem[]
  onDailyGoalChange: (value: number) => void
  onWeeklyGoalChange: (value: number) => void
  onAddAdvancedGoal: AddGoal
  onUpdateAdvancedGoal: (
    id: string,
    patch: Partial<Omit<AdvancedGoal, 'id' | 'createdAt'>>,
  ) => void
  onDeleteAdvancedGoal: (id: string) => void
  onStartSession: (
    subjectId?: string,
    minutes?: number,
    context?: RoutineSessionContext,
  ) => void
  onAddSubjectRequest?: () => void
}

export default function StudyPlanPage({
  sessions,
  subjects,
  weeklyGoal,
  dailyGoal,
  advancedGoals, progressEntries,
  routineItems,
  onDailyGoalChange,
  onWeeklyGoalChange,
  onAddAdvancedGoal,
  onUpdateAdvancedGoal,
  onDeleteAdvancedGoal,
  onStartSession,
  onAddSubjectRequest,
}: StudyPlanPageProps) {
  const { language, t, tr } = useI18n()
  const plan =
    getStudyPlan({
      sessions,
      subjects,
      weeklyGoal,
      dailyGoal,
      routineItems,
      advancedGoals,
    })

  const dailyPercent =
    Math.min(
      100,
      Math.round(
        (plan.todayCompletedMinutes /
          dailyGoal) *
          100,
      ),
    )

  const weeklyPercent =
    Math.min(
      100,
      Math.round(
        (plan.weeklyCompletedMinutes /
          weeklyGoal) *
          100,
      ),
    )

  const weeklyHours =
    Math.round(
      (plan.weeklyCompletedMinutes /
        60) *
        10,
    ) / 10

  const weeklyGoalHours =
    Math.round(weeklyGoal / 60)

  return (
    <PageContainer>
      <PageHeader
        title={t('studyPlan')}
        description={t(
          'studyPlanPageQuestion',
        )}
      />

      <div className="study-plan-v5">
        <GoalsPanel goals={advancedGoals} sessions={sessions} entries={progressEntries} subjects={subjects} routines={routineItems}
          onAdd={onAddAdvancedGoal} onUpdate={onUpdateAdvancedGoal} onDelete={onDeleteAdvancedGoal} onStart={onStartSession}/>
        <section className="glass-panel study-plan-action-panel">
          <div className="study-plan-section-head">
            <div>
              <div className="eyebrow">
                {tr('Today', 'ئەمڕۆ')}
              </div>
              <h2>
                {tr('Suggested sessions', 'سێشنە پێشنیارکراوەکان')}
              </h2>
            </div>

            {plan.bestTime && (
              <div className="study-plan-best-time">
                <span>{tr('Best window', 'باشترین کات')}</span>
                <strong>
                  {plan.bestTime}
                </strong>
              </div>
            )}
          </div>

          <div className="study-plan-rationale">
            <div>
              <span>{tr('Why this plan', 'بۆچی ئەم پلانە')}</span>
              <strong>
                {plan.priority === 'high'
                  ? tr('High', 'زۆر')
                  : plan.priority === 'medium'
                    ? tr('Medium', 'ناوەند')
                    : tr('Low', 'کەم')}{' '}
                {tr('priority', 'گرنگی')}
              </strong>
            </div>
            <p>{localizeUiText(language, plan.rationale)}</p>
          </div>

          <div className="study-plan-list">
            {plan.items.length === 0 ? (
              <div className="study-plan-empty study-plan-empty-v4">
                <span>
                  {tr('Add a subject and FOCUS will build the first useful plan from it.', 'بابەتێک زیاد بکە و FOCUS یەکەم پلانی بەسوودت بۆ دروست دەکات.')}
                </span>

                {onAddSubjectRequest && (
                  <button
                    type="button"
                    className="cyber-btn"
                    onClick={onAddSubjectRequest}
                  >
                    <Plus size={15} />
                    {tr('Add subject', 'زیادکردنی بابەت')}
                  </button>
                )}
              </div>
            ) : (
              plan.items.map(
                (item, index) => (
                  <article
                    key={`${item.subjectId}-${index}`}
                    className="study-plan-item"
                    style={
                      {
                        '--plan-subject':
                          item.subjectColor ||
                          'var(--primary-glow)',
                      } as CSSProperties
                    }
                  >
                    <div className="study-plan-item-copy">
                      <span className="study-plan-item-dot" />
                      <div>
                        <strong>
                          {item.subjectName}
                        </strong>
                        <p>
                          {localizeUiText(language, item.reason)}
                        </p>
                      </div>
                    </div>

                    <div className="study-plan-action">
                      <div className="study-plan-duration">
                        <strong className="mono">
                          {item.minutes}
                          {language === 'ku'
                            ? ' خولەک'
                            : 'm'}
                        </strong>
                        {item.todayCompletedMinutes >
                          0 && (
                          <span>
                            {item.todayCompletedMinutes}
                            {language === 'ku'
                              ? ' خولەک '
                              : 'm '}
                            {tr('done today', 'ئەمڕۆ تەواو کرا')}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        className="study-plan-start"
                        onClick={() =>
                          onStartSession(
                            item.subjectId,
                            item.minutes,
                            item.routineContext,
                          )
                        }
                      >
                        {tr('Start focus', 'دەستپێکردنی سەرنج')}
                      </button>
                    </div>
                  </article>
                ),
              )
            )}
          </div>
        </section>

        <details className="workspace-disclosure plan-review"><summary>{tr('Weekly plan & time targets','پلانی هەفتانە و ئامانجی کات')}</summary>
        <section className="study-plan-overview">
          <article className="glass-panel study-plan-progress-card">
            <div className="study-plan-progress-head">
              <div>
                <span>{tr('Today', 'ئەمڕۆ')}</span>
                <strong className="mono">
                  {plan.todayCompletedMinutes}
                  {language === 'ku'
                    ? ' خولەک'
                    : 'm'}
                  <small>
                    {' / '}
                    {dailyGoal}
                    {language === 'ku'
                      ? ' خولەک'
                      : 'm'}
                  </small>
                </strong>
              </div>
              <b className="mono">
                {dailyPercent}%
              </b>
            </div>

            <div className="study-plan-progress-track">
              <div
                style={{
                  width: `${dailyPercent}%`,
                }}
              />
            </div>

            <p>
              {plan.todayRemainingMinutes > 0
                ? tr(`${plan.todayRemainingMinutes}m left to close today.`, `${plan.todayRemainingMinutes} خولەک ماوە بۆ تەواوکردنی ئەمڕۆ.`)
                : tr('Daily target complete. Keep the rhythm, not the pressure.', 'ئامانجی ڕۆژانە تەواو بوو. ڕێتمەکەت بپارێزە، نە فشارەکە.')}
            </p>
          </article>

          <article className="glass-panel study-plan-progress-card">
            <div className="study-plan-progress-head">
              <div>
                <span>{tr('This week', 'ئەم هەفتەیە')}</span>
                <strong className="mono">
                  {weeklyHours}h
                  <small>
                    / {weeklyGoalHours}h
                  </small>
                </strong>
              </div>
              <b className="mono">
                {weeklyPercent}%
              </b>
            </div>

            <div className="study-plan-progress-track">
              <div
                style={{
                  width: `${weeklyPercent}%`,
                }}
              />
            </div>

            <p>
              {plan.weeklyRemainingMinutes > 0
                ? tr(`${Math.round(
                    (plan.weeklyRemainingMinutes /
                      60) *
                      10,
                  ) / 10}h left this week.`, `${Math.round(
                    (plan.weeklyRemainingMinutes /
                      60) *
                      10,
                  ) / 10} کاتژمێر لەم هەفتەیە ماوە.`)
                : tr('Weekly target complete. Protect the consistency you built.', 'ئامانجی هەفتانە تەواو بوو. بەردەوامییەکەی دروستت کردووە بپارێزە.')}
            </p>
          </article>
        </section>

        <section className="glass-panel study-plan-allocation-panel">
          <div className="study-plan-section-head">
            <div>
              <div className="eyebrow">
                {tr('Balance', 'هاوسەنگی')}
              </div>
              <h2>
                {tr('Weekly subject allocation', 'دابەشکردنی هەفتانەی بابەتەکان')}
              </h2>
            </div>
          </div>

          <div className="subject-allocation-grid">
            {plan.subjectAllocations.map(
              (allocation) => (
                <article
                  key={
                    allocation.subjectId
                  }
                  className="subject-allocation-card"
                  style={
                    {
                      '--allocation-color':
                        allocation.subjectColor ||
                        'var(--primary-glow)',
                    } as CSSProperties
                  }
                >
                  <div className="subject-allocation-head">
                    <div>
                      <span className="subject-allocation-dot" />
                      <strong>
                        {allocation.subjectName}
                      </strong>
                    </div>

                    <span
                      className={`subject-allocation-status ${allocation.status}`}
                    >
                      {allocation.status ===
                      'needs_attention'
                        ? tr('Behind', 'دواکەوتوو')
                        : allocation.status ===
                            'completed'
                          ? tr('Done', 'تەواو')
                          : tr('On track', 'لە ڕێگای دروستدایە')}
                    </span>
                  </div>

                  <div className="subject-allocation-value mono">
                    {
                      allocation.completedMinutesThisWeek
                    }
                    {language === 'ku'
                      ? ' خولەک'
                      : 'm'}
                    <small>
                      {' / '}
                      {allocation.targetMinutes}
                      {language === 'ku'
                        ? ' خولەک'
                        : 'm'}
                    </small>
                  </div>

                  <div className="subject-allocation-track">
                    <div
                      style={{
                        width: `${allocation.percent}%`,
                      }}
                    />
                  </div>

                  <div className="subject-allocation-footer">
                    <span>
                      {allocation.remainingMinutes >
                      0
                        ? tr(`${allocation.remainingMinutes}m left this week`, `${allocation.remainingMinutes} خولەک لەم هەفتەیە ماوە`)
                        : tr('Target met', 'ئامانج پێکرا')}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        onStartSession(
                          allocation.subjectId,
                          25,
                        )
                      }
                    >
                      {tr('25 min', '٢٥ خولەک')}
                    </button>
                  </div>
                </article>
              ),
            )}
          </div>
        </section>

        <section className="glass-panel planning-targets-panel">
          <div className="study-plan-section-head">
            <div>
              <div className="eyebrow">
                {tr('Targets', 'ئامانجەکان')}
              </div>
              <h2>
                {tr('Planning baseline', 'بنەمای پلان')}
              </h2>
              <p>
                {tr('Set the amount of focused time FOCUS should plan around.', 'بڕی کاتی سەرنج دیاری بکە کە FOCUS پلانی لەسەر بنیات بنێت.')}
              </p>
            </div>
          </div>

          <div className="planning-targets-grid">
            <label>
              <span>{tr('Daily focus', 'سەرنجی ڕۆژانە')}</span>
              <select
                value={dailyGoal}
                onChange={(event) =>
                  onDailyGoalChange(
                    Number(
                      event.target.value,
                    ),
                  )
                }
              >
                <option value={30}>
                  {tr('30m / day', '٣٠ خولەک / ڕۆژ')}
                </option>
                <option value={60}>
                  {tr('1h / day', '١ کاتژمێر / ڕۆژ')}
                </option>
                <option value={90}>
                  {tr('1.5h / day', '١.٥ کاتژمێر / ڕۆژ')}
                </option>
                <option value={120}>
                  {tr('2h / day', '٢ کاتژمێر / ڕۆژ')}
                </option>
                <option value={180}>
                  {tr('3h / day', '٣ کاتژمێر / ڕۆژ')}
                </option>
                <option value={240}>
                  {tr('4h / day', '٤ کاتژمێر / ڕۆژ')}
                </option>
              </select>
            </label>

            <label>
              <span>{tr('Weekly focus', 'سەرنجی هەفتانە')}</span>
              <select
                value={weeklyGoal}
                onChange={(event) =>
                  onWeeklyGoalChange(
                    Number(
                      event.target.value,
                    ),
                  )
                }
              >
                <option value={300}>
                  {tr('5h / week', '٥ کاتژمێر / هەفتە')}
                </option>
                <option value={600}>
                  {tr('10h / week', '١٠ کاتژمێر / هەفتە')}
                </option>
                <option value={900}>
                  {tr('15h / week', '١٥ کاتژمێر / هەفتە')}
                </option>
                <option value={1200}>
                  {tr('20h / week', '٢٠ کاتژمێر / هەفتە')}
                </option>
                <option value={1500}>
                  {tr('25h / week', '٢٥ کاتژمێر / هەفتە')}
                </option>
                <option value={1800}>
                  {tr('30h / week', '٣٠ کاتژمێر / هەفتە')}
                </option>
              </select>
            </label>
          </div>
        </section>
        </details>
      </div>
    </PageContainer>
  )
}
