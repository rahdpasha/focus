import assert from 'node:assert/strict'
import test from 'node:test'
import { byDeadline, goalView, quickDue, readGoals } from '../src/utils/goalTracking.ts'
import { readProgressEntries } from '../src/utils/activityProgress.ts'
import { readCounts, readMeasure } from '../src/utils/goalMeasures.ts'

const goal = {
  id: 'finish',
  title: 'Finish the book',
  subjectId: 'books',
  routineItemId: 'atomic',
  targetMinutes: null,
  deadline: null,
  priority: 'medium',
  status: 'active',
  createdAt: '2026-12-01T08:00:00Z',
}
const measure = { unit: 'chapters', total: 20 }
const entry = (n, fields) => ({
  id: String(n),
  subjectId: 'books',
  routineItemId: 'atomic',
  createdAt: new Date(Date.UTC(2026, 11, n, 10)).toISOString(),
  stoppedAt: '',
  nextStep: '',
  note: '',
  ...fields,
})

test('optional dates and measurements round trip, and legacy timed goals keep their precise deadline', () => {
  const timed = { ...goal, id: 'timed', deadline: '2026-12-04T15:10:00Z', targetMinutes: 50 }
  const data = readGoals(JSON.parse(JSON.stringify([goal, timed, timed])))
  assert.equal(data.length, 2)
  assert.equal(data[1].deadline, timed.deadline)
  assert.equal(data[1].targetMinutes, 50)
  const v = goalView(data[0], [], [])
  assert.equal(v.date, null)
  assert.equal(v.days, null)
  assert.equal(v.current, undefined)
  assert.equal(v.total, undefined)
  assert.equal(v.overdue, false)
})
test('calendar deadlines use local days, including week and end-of-month shortcuts', () => {
  const today = new Date(2026, 11, 4, 23, 50)
  assert.equal(quickDue('week', today), '2026-12-11')
  assert.equal(quickDue('month', new Date(2024, 0, 31)), '2024-02-29')
  assert.equal(quickDue('month', new Date(2026, 11, 31)), '2027-01-31')
  const views = [null, '2026-12-05', '2026-12-04', '2026-12-03']
    .map((deadline) => goalView({ ...goal, deadline }, [], [], today))
    .sort(byDeadline)
  assert.deepEqual(
    views.map((v) => [v.days, v.overdue]),
    [
      [-1, true],
      [0, false],
      [1, false],
      [null, false],
    ],
  )
})
test('only confirmed counts apply to a goal on its exact activity and unit', () => {
  const measured = { ...goal, measure }
  const notes = [
    entry(4, { stoppedAt: 'Chapter 12', nextStep: 'Chapter 13' }),
    entry(4, { routineItemId: 'other', counts: { chapters: 19 } }),
    entry(3, { subjectId: 'another', counts: { chapters: 7 } }),
    entry(2, { counts: { pages: 160 } }),
  ]
  assert.equal(goalView(measured, [], notes).current, undefined)
  const reported = goalView(measured, [], [...notes, entry(3, { counts: { chapters: 12 } })])
  assert.equal(reported.current, 12)
  assert.equal(reported.next, 'Chapter 13')
  assert.equal(goalView(measured, [], [entry(3, { counts: { chapters: 0 } })]).current, 0)
})
test('editing a baseline takes effect until the next confirmed activity count', () => {
  const measured = { ...goal, measure: { ...measure, current: 10, asOf: '2026-12-04T09:00:00Z' } }
  const reports = [entry(2, { counts: { chapters: 6 } }), entry(5, { counts: { chapters: 12 } })]
  assert.equal(goalView(measured, [], reports.slice(0, 1)).current, 10)
  assert.equal(goalView(measured, [], reports).current, 12)
  assert.equal(
    goalView({ ...measured, status: 'completed', completedAt: '2026-12-04T11:00:00Z' }, [], reports)
      .current,
    10,
  )
})
test('count-only checkpoints survive backup decoding and retries update the same entry', () => {
  const records = [
    entry(3, { counts: { chapters: 12 } }),
    entry(3, { counts: { chapters: 13 } }),
    entry(4, { counts: { pages: -1 } }),
  ]
  const stored = readProgressEntries(JSON.parse(JSON.stringify(records)))
  assert.equal(stored.length, 1)
  assert.equal(stored[0].counts.chapters, 13)
  assert.equal(stored[0].stoppedAt, '')
  assert.equal(readCounts({ chapters: 1.5 }), undefined)
  assert.equal(readMeasure({ unit: '__proto__', total: 1 }), undefined)
  assert.equal(readMeasure({ unit: 'pages', total: 0 }), undefined)
})
test('linked minute goals count matching sessions and honor precise legacy cutoff and completion', () => {
  const session = {
    subjectId: 'books',
    routineItemId: 'atomic',
    completed: true,
    actualDuration: 600,
    completedAt: new Date('2026-12-03T08:00:00Z'),
  }
  const timed = { ...goal, targetMinutes: 25, deadline: '2026-12-03T09:00:00Z' }
  const sessions = [
    session,
    { ...session, routineItemId: 'other' },
    { ...session, completedAt: new Date('2026-12-03T10:00:00Z') },
  ]
  assert.equal(goalView(timed, sessions, []).current, 10)
  assert.equal(goalView({ ...timed, deadline: null }, sessions, []).current, 20)
  assert.equal(goalView({ ...timed, deadline: '2026-12-02' }, sessions, []).current, 20)
  assert.equal(
    goalView(
      { ...timed, deadline: null, status: 'completed', completedAt: '2026-12-03T09:30:00Z' },
      sessions,
      [],
    ).current,
    10,
  )
})

test('acknowledging an offline batch preserves a newer goal edit and a newly created goal', async () => {
  const { pendingAfterUpload, mergeById } = await import('../src/storage/offlineSync.ts')
  const edited = { ...goal, deadline: '2026-12-20' }
  const extra = { ...goal, id: 'additional' }
  const current = [edited, extra]
  const pending = pendingAfterUpload([goal.id, extra.id], [goal.id], [goal], current)
  assert.deepEqual(pending, [goal.id, extra.id])
  assert.deepEqual(mergeById([goal], current, pending), current)
  assert.deepEqual(pendingAfterUpload(pending, pending, current, current), [])
})
