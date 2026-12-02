import test from 'node:test'
import assert from 'node:assert/strict'
import { calendarDayOffset, progressHistory, readProgressEntries } from '../src/utils/activityProgress.ts'
import { createOfflineMutationState, mergeOfflineMutations } from '../src/storage/offlineSync.ts'

const first = { id: '1', subjectId: 'books', routineItemId: 'atomic', createdAt: '2026-12-01T09:00:00.000Z', stoppedAt: ' Chapter 12 ', nextStep: 'Chapter 13', note: '', sessionId: 'session-1' }
const second = { ...first, id: '2', createdAt: '2026-12-02T09:00:00.000Z', stoppedAt: 'Chapter 13' }

test('old backups, partial entries and retry IDs normalize without inventing progress', () => {
  assert.deepEqual(readProgressEntries(undefined), [])
  assert.deepEqual(readProgressEntries([{}, { ...first, createdAt: '?' }, { ...first, nextStep: ' ', stoppedAt: '' }]), [])
  const [saved, nextOnly] = readProgressEntries([first, first, { ...second, stoppedAt: '', note: undefined }])
  assert.equal(saved.stoppedAt, 'Chapter 12')
  assert.equal(saved.sessionId, first.sessionId)
  assert.equal(nextOnly.note, '')
  assert.equal(nextOnly.stoppedAt, '')
})

test('a corrected older entry keeps its place and sibling activities have independent histories', () => {
  const entries = readProgressEntries([second, first, { ...first, stoppedAt: 'p. 72' },
    { ...second, id: '3', routineItemId: 'other-book' }, { ...first, id: '4', routineItemId: undefined }])
  assert.deepEqual(progressHistory(entries, first).map(x => x.id), ['2', '1'])
  assert.equal(progressHistory(entries, first)[1].stoppedAt, 'p. 72')
  assert.equal(progressHistory(entries, { subjectId: 'books' })[0].id, '4')
  assert.deepEqual(progressHistory(entries, { subjectId: 'course', routineItemId: 'atomic' }), [])
})

test('offline edits merge by entry ID and keep entries added on other devices', () => {
  const cloud = { subjects: [{ id: 'real', name: 'Books' }], progressEntries: [{ ...second, subjectId: 'real' }], sessions: [], advancedGoals: [], routineItems: [], settings: {}, weeklyGoalsHistory: {} }
  const local = { ...cloud, subjects: [{ id: 'books', name: 'Books' }], progressEntries: [first] }
  const changes = createOfflineMutationState()
  changes.subjectIds.push('books')
  changes.progressIds.push(first.id)
  const result = mergeOfflineMutations(cloud, local, changes)
  assert.equal(result.progressEntries.length, 2)
  assert.equal(result.progressEntries.find(entry => entry.id === first.id).subjectId, 'real')
  assert.equal(mergeOfflineMutations(result, local, changes).progressEntries.length, 2)
})

test('Yesterday follows local calendar midnight even when only two minutes elapsed', () => {
  assert.equal(calendarDayOffset(new Date(2026, 11, 1, 23, 59), new Date(2026, 11, 2, 0, 1)), 1)
})
