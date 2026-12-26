// Only jacket information and reference URLs are public. The personal writing
// comes from one RLS-protected volume at a time, never from the tracker RPC.
export const CATALOG = [
  {
    slug: 'niaga',
    title: 'The Fourth Chair',
    subject: 'MR & RAR',
    number: 'I',
  },
  {
    slug: 'cuba',
    title: 'Before You Set Sail',
    subject: 'New ventures',
    number: 'II',
  },
  {
    slug: 'rentak',
    title: 'Seventeen Minutes',
    subject: 'Discipline',
    number: 'III',
  },
  {
    slug: 'wang',
    title: 'What You Keep',
    subject: 'Money',
    number: 'IV',
  },
  {
    slug: 'hidup',
    title: 'An Ordinary Tuesday',
    subject: 'Life & purpose',
    number: 'V',
  },
  {
    slug: 'kawan',
    title: 'Pull Up a Chair',
    subject: 'Friendship',
    number: 'VI',
  },
  {
    slug: 'kasih',
    title: 'Two Chairs at Dusk',
    subject: 'Love & trust',
    number: 'VII',
  },
  {
    slug: 'pimpin',
    title: 'When You Have a Team',
    subject: 'Leadership',
    number: 'VIII',
  },
]
export const REFERENCES = {
  sba: [
    'SBA · Calculate your break-even point',
    'https://legacy.sba.gov/business-guide/plan-your-business/calculate-your-startup-costs/break-even-point',
  ],
  idea: [
    'SBA · How to test a business idea',
    'https://www.sba.gov/blog/2018/2018-10/you-have-business-idea-whats-next/',
  ],
  cfpb: [
    'CFPB · Cash flow budget worksheet',
    'https://www.consumerfinance.gov/documents/10038/cfpb_creating-cash-flow-budget_tool_2021-08.pdf',
  ],
  pidm: [
    'PIDM · Emergency savings calculator',
    'https://www.pidm.gov.my/finlit/pidm-emergency-savings-calculator',
  ],
  akpk: [
    'AKPK · Personal financial counselling',
    'https://www.malaysia.gov.my/my/categories/kewangan-percukaian/pendidikan-kewangan/khidmat-nasihat-kewangan-oleh-akpk',
  ],
}
const string = (x) => typeof x === 'string' && x.length > 0 && x.length <= 2400
const paragraphs = (items, n) => Array.isArray(items) && items.length === n && items.every(string)
export const pageCount = 30
export const pageOf = (chapter) => 4 + chapter * 4
export function validVolume(book, slug) {
  return (
    !!book &&
    book.language === 'en' &&
    CATALOG.some((c) => c.slug === slug && c.title === book.title) &&
    [book.subject, book.dedication, book.subtitle].every(string) &&
    paragraphs(book.opening, 2) &&
    paragraphs(book.closing, 1) &&
    Array.isArray(book.refs) &&
    book.refs.every((k) => typeof k === 'string' && Object.hasOwn(REFERENCES, k)) &&
    Array.isArray(book.chapters) &&
    book.chapters.length === 6 &&
    book.chapters.every(
      (c) =>
        c && [c.title, c.exercise, c.prompt].every(string) && paragraphs(c.pages, 3) && paragraphs(c.steps, 3)
    )
  )
}
export function indexBook(book) {
  return [
    { kind: 'cover', title: book.title, search: book.subtitle },
    { kind: 'contents', title: 'Contents', search: book.dedication },
    ...book.opening.map((body, i) => ({
      kind: 'letter',
      title: 'A letter to you',
      body,
      search: body,
      part: i,
    })),
    ...book.chapters.flatMap((chapter, i) => [
      ...chapter.pages.map((body, part) => ({
        kind: 'chapter',
        chapter: i,
        part,
        body,
        title: chapter.title,
        search: body,
      })),
      {
        kind: 'practice',
        chapter: i,
        title: chapter.exercise,
        search: chapter.steps.join(' ') + ' ' + chapter.prompt,
      },
    ]),
    { kind: 'end', title: 'A final note', body: book.closing[0], search: book.closing[0] },
    { kind: 'after', title: 'After reading', search: '' },
  ]
}
export function findPages(pages, query) {
  const q = query.trim().toLocaleLowerCase('ms-MY')
  if (!q) return []
  return pages.flatMap((page, i) => {
    const value = (page.title + ' ' + page.search).replaceAll('|', ' ')
    const pos = value.toLocaleLowerCase('ms-MY').indexOf(q)
    if (pos < 0) return []
    return [
      {
        i,
        title: page.title,
        excerpt:
          (pos > 25 ? '…' : '') +
          value.slice(Math.max(0, pos - 25), pos + 80) +
          (pos + 80 < value.length ? '…' : ''),
      },
    ]
  })
}
export const volumeKey = (slug) => 'reading:' + slug
export const stepKey = (slug, i) => 'exercise:' + slug + '_' + i
export const currentBook = (entries) =>
  CATALOG.filter((b) => entries[volumeKey(b.slug)]).sort(
    (a, b) => entries[volumeKey(b.slug)].at - entries[volumeKey(a.slug)].at
  )[0]
