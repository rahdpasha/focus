import { useI18n } from '../../useI18n'
import type { GoalView } from '../../utils/goalTracking'
import { unitLabels } from '../../utils/goalMeasures'

export function GoalDetails({ view, showNext = true }: { view: GoalView; showNext?: boolean }) {
  const { tr, language } = useI18n()
  const { goal, date, days, total, current } = view
  const unit = goal.measure
    ? tr(unitLabels[goal.measure.unit][0], unitLabels[goal.measure.unit][1]).toLocaleLowerCase()
    : tr('minutes', 'خولەک')
  const due =
    days === null
      ? tr('No deadline', 'بێ کۆتا مۆڵەت')
      : view.overdue && days === 0
        ? tr('Past due today', 'مۆڵەتەکە ئەمڕۆ تێپەڕی')
        : days === 0
          ? tr('Due today', 'مۆڵەتەکە ئەمڕۆیە')
          : days === 1
            ? tr('Due tomorrow', 'مۆڵەتەکە سبەیە')
            : days < 0
              ? tr(
                  `${-days} ${days === -1 ? 'day' : 'days'} overdue`,
                  `${-days} ڕۆژ بەسەر مۆڵەتەکەدا تێپەڕیوە`,
                )
              : tr(`${days} days remaining`, `${days} ڕۆژ ماوە`)
  return (
    <div className="goal-details">
      <small className={view.overdue ? 'goal-past-due' : undefined}>
        {date ? (
          <time dateTime={goal.deadline!}>
            {view.complete ? tr('Due', 'کۆتا مۆڵەت') : due} ·{' '}
            {date.toLocaleDateString(language === 'ku' ? 'ckb-IQ' : 'en', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </time>
        ) : (
          due
        )}
      </small>
      {total !== undefined && (
        <div className="goal-quantity">
          <span>
            {current !== undefined
              ? tr(`${current} of ${total} ${unit}`, `${current} لە ${total} ${unit}`)
              : tr(`Target · ${total} ${unit}`, `ئامانج · ${total} ${unit}`)}
          </span>
          {current !== undefined && (
            <progress max={total} value={Math.min(current, total)} aria-label={goal.title} />
          )}
        </div>
      )}
      {showNext && view.next && (
        <p>
          {tr('Next', 'دواتر')} · <bdi>{view.next}</bdi>
        </p>
      )}
    </div>
  )
}
