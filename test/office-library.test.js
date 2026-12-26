import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  CATALOG,
  validVolume,
  indexBook,
  currentBook,
  pageCount,
  pageOf,
  findPages,
  stepKey,
  volumeKey,
} from '../src/office/library.js'
import { validEntries, validEntry } from '../src/office/entries.js'

const volume = (c) => ({
  language: 'en',
  title: c.title,
  subject: c.subject,
  subtitle: 'Test book',
  dedication: 'For the reader',
  opening: ['The first page', 'The second page'],
  closing: ['A final word'],
  refs: [],
  chapters: Array.from({ length: 6 }, (_, i) => ({
    title: 'Title ' + i,
    pages: ['Begin|again', 'Middle', 'End'],
    exercise: 'Practice ' + i,
    steps: ['One', 'Two', 'Three'],
    prompt: 'Where next?',
  })),
})

test('eight distinct covers, English books, correct spreads, chapter pages and searchable exercises', () => {
  assert.equal(CATALOG.length, 8)
  assert.equal(new Set(CATALOG.map((c) => c.title)).size, 8)
  const jackets = new Set()
  for (const c of CATALOG) {
    const image = readFileSync(new URL('../public/books/' + c.slug + '.webp', import.meta.url))
    assert.equal(image.toString('ascii', 8, 12), 'WEBP')
    jackets.add(image.subarray(0, 300).toString('hex'))
    const book = volume(c)
    assert.ok(validVolume(book, c.slug))
    assert.equal(validVolume({ ...book, language: 'ms' }, c.slug), false)
    assert.equal(validVolume({ ...book, chapters: book.chapters.slice(1) }, c.slug), false)
    assert.equal(validVolume({ ...book, refs: ['not-in-catalog'] }, c.slug), false)
    const pages = indexBook(book)
    assert.equal(pages.length, pageCount)
    assert.equal(pages[29].kind, 'after')
    assert.equal(pages[28].kind, 'end')
    for (let i = 0; i < 6; i++) {
      assert.equal(pages[pageOf(i)].chapter, i)
      assert.equal(pages[pageOf(i) + 3].kind, 'practice')
    }
    assert.equal(findPages(pages, 'Begin again').length, 6)
    assert.equal(findPages(pages, 'where NEXT').length, 6)
    assert.equal(findPages(pages, '   ').length, 0)
    assert.equal(findPages(pages, 'title 4')[0].i, pageOf(4))
  }
  assert.equal(jackets.size, 8)
})

test('restore the most recent book across valid remote and locally queued entries', () => {
  const first = CATALOG[0],
    second = CATALOG[1]
  const slots = {
    [volumeKey(first.slug)]: { page: 26, marks: [1, 2], at: 2 },
    [volumeKey(second.slug)]: { page: 3, marks: [9], at: 3 },
    [stepKey(first.slug, 5)]: { checked: [0, 2], text: 'My note', at: 2 },
    ['margin:' + second.slug + '_13']: { at: 3, text: 'My margin' },
    'note:example': { text: 'Valid note', at: 2 },
    'reading:unknown': { page: 0, marks: [], at: 4 },
    'reading:wang': { page: pageCount, marks: [], at: 4 },
    'exercise:niaga_6': { checked: [], at: 4 },
    'exercise:niaga_1': { checked: [0, 0], at: 5 },
    'margin:wang_30': { text: 'Invalid page', at: 8 },
    'mission:broken': { at: 1 },
    'note:bad': { text: 'x'.repeat(1201), at: 2 },
    'avatar:999': { face: 3, color: '#123123', name: 'test' },
  }
  const safe = validEntries(slots)
  assert.equal(Object.keys(safe).length, 5)
  assert.equal(currentBook(safe), second)
  assert.equal(currentBook({}), undefined)
  assert.equal(validEntry('exercise:niaga_0', { at: 1, text: 'x'.repeat(1501) }), false)
  assert.equal(validEntry('reading:niaga', { at: 1, page: 0, marks: [30] }), false)
  assert.deepEqual(validEntries([]), {})
  assert.deepEqual(validEntries(null), {})
})

test('personal manuscripts are loaded separately from the office snapshot and chat', () => {
  const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
  const sql = read('supabase/migrations/20261226030502_office_reading_room.sql')
  assert.match(sql, /enable row level security/i)
  assert.match(sql, /for select to authenticated using \(\(select auth.uid\(\)\)=user_id\)/i)
  assert.doesNotMatch(sql, /grant (?:insert|update|all)/i)
  const reader = read('src/office/Library.jsx')
  assert.match(reader.replace(/\s/g, ''), /\.eq\('user_id',g.userId\)\.eq\('slug',slug\)/)
  for (const file of ['api/office-chat.js', 'supabase/migrations/20261226033819_office_pack_planner.sql']) {
    assert.doesNotMatch(read(file), /mr_rar_office_books/)
  }
})
