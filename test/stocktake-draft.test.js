import test from 'node:test'
import assert from 'node:assert/strict'
import { currentCounts, editCount } from '../src/lib/stocktakeDraft.js'
for (const column of ['stock', 'current_quantity']) {
  const rows = [
    { id: 'a', name: 'A', [column]: 12 },
    { id: 'b', name: 'B', [column]: 16 },
  ]
  test(column + ' keeps a draft on return from the office while unrelated stock updates', () => {
    const draft = editCount({}, rows[0], column, '0')
    const next = [{ ...rows[0] }, { ...rows[1], [column]: 7 }]
    const result = currentCounts(next, column, draft)
    assert.deepEqual(result.counts, { a: '0', b: '7' })
    assert.deepEqual(result.conflicts, [])
    assert.deepEqual(result.resolved, [])
    assert.deepEqual(editCount(draft, rows[0], column, '12'), {})
  })
  test(
    column + ' requires a recount when the same balance changes and retires matched or archived rows',
    () => {
      const draft = editCount({}, rows[0], column, '18')
      const next = [{ ...rows[0], [column]: 14 }]
      const { conflicts } = currentCounts(next, column, draft)
      assert.deepEqual(conflicts, [{ id: 'a', name: 'A', latest: 14, baseline: 12, text: '18' }])
      const rechecked = editCount(draft, next[0], column, '18')
      assert.deepEqual(currentCounts(next, column, rechecked).conflicts, [])
      assert.deepEqual(currentCounts([{ ...next[0], [column]: 18 }], column, rechecked).resolved, ['a'])
      assert.deepEqual(currentCounts([], column, draft).resolved, ['a'])
      const blank = editCount({}, rows[0], column, '')
      assert.equal(currentCounts(next, column, blank).conflicts.length, 1)
      assert.deepEqual(currentCounts(rows, column, blank).counts, { a: '', b: '16' })
    }
  )
}
