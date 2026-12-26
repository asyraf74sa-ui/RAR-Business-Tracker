import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  BookOpenCheck,
  Check,
  ChevronRight,
  CloudCheck,
  CloudOff,
  ExternalLink,
  LibraryBig,
  List,
  LoaderCircle,
  Moon,
  PencilLine,
  RotateCcw,
  Search,
  Sun,
  Type,
  X,
} from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { stations } from './floors.js'
import {
  CATALOG,
  currentBook,
  findPages,
  indexBook,
  pageCount,
  pageOf,
  REFERENCES,
  stepKey,
  validVolume,
  volumeKey,
} from './library.js'
import { Icon, Press } from './ui.jsx'
import './library.css'

function Jacket({ volume }) {
  return (
    <span className={'pustaka-cover cover-' + volume.slug}>
      <img src={'/books/' + volume.slug + '.webp'} alt="" draggable="false" width={850} height={1276} />
      <span className="pustaka-type">
        <span>{volume.number}</span>
        <strong>{volume.title}</strong>
        <em>{volume.subject}</em>
      </span>
    </span>
  )
}

function Shelves({ g, pick }) {
  const entries = g.live.entries
  const last = currentBook(entries)
  return (
    <div className="pustaka-hall">
      <div className="pustaka-welcome">
        <div>
          <small>Director’s office · Level 8</small>
          <h3>{g.team[0].name}’s private library</h3>
        </div>
        {last && (
          <Press primary onClick={() => pick(last)}>
            <BookOpen /> Continue reading · p. {entries[volumeKey(last.slug)].page + 1}
          </Press>
        )}
      </div>
      <div className="pustaka-shelf">
        {CATALOG.map((v) => {
          const saved = entries[volumeKey(v.slug)]
          return (
            <button
              type="button"
              className="pustaka-tome"
              key={v.slug}
              onClick={() => pick(v)}
              aria-label={'Pick up ' + v.title}
            >
              <Jacket volume={v} />
              <span className="pustaka-plaque">
                {saved?.finished ? (
                  <>
                    <BookOpenCheck /> Finished
                  </>
                ) : saved ? (
                  <>
                    p. {saved.page + 1} / {pageCount}
                  </>
                ) : (
                  'Pick up'
                )}
              </span>
            </button>
          )
        })}
      </div>
      <div className="pustaka-credit">
        <BookOpen />
        Pick a book and settle into your reading chair. Your place is saved to your account.
      </div>
    </div>
  )
}

const readingSteps = {
  niaga: ['Try the bundle calculator', 'packs'],
  cuba: ['Write down an idea', 'journal'],
  rentak: ['Set a focus timer', 'focus'],
  wang: ['Try the sales planner', 'vision'],
  hidup: ['Write a letter to yourself', 'journal'],
  kawan: ['Visit the café', 'cafe'],
  kasih: ['Take a break in the garden', 'garden'],
  pimpin: ['Call a meeting', 'agenda'],
}
function Afterword({ book, volume, g, go, shelf, progress, mark }) {
  const [caption, panel, props] = readingSteps[volume.slug]
  const done = book.chapters.filter(
    (_, i) => g.live.entries[stepKey(volume.slug, i)]?.checked?.length === 3
  ).length
  return (
    <div className="pustaka-after">
      <span className="pustaka-small">After reading</span>
      <h3>What will you take with you?</h3>
      <p>
        {done
          ? `You’ve completed ${done} of 6 exercises.`
          : 'Pick one exercise that fits your life right now. The others can wait.'}
      </p>
      <button onClick={() => go(1)}>
        <List /> Back to contents
      </button>
      <button
        onClick={() =>
          panel === 'garden'
            ? g.perform(stations(10, 'sofa')[0], 'renung', { seat: true, chime: 'kerusi' })
            : g.open(panel, props)
        }
      >
        <ArrowRight />
        {caption}
      </button>
      {!!book.refs.length && (
        <div className="pustaka-refs">
          <span className="pustaka-small">Further reading</span>
          {book.refs.map((k) => (
            <a key={k} href={REFERENCES[k][1]} target="_blank" rel="noopener noreferrer">
              {REFERENCES[k][0]} <ExternalLink />
            </a>
          ))}
        </div>
      )}
      <button
        className="pustaka-end"
        onClick={() => {
          mark({ ...progress, finished: true })
          shelf()
        }}
      >
        <BookOpenCheck /> {progress.finished ? 'Back to the shelf' : 'Finish this book'}
      </button>
    </div>
  )
}
const paragraph = (text) => text.split('|').map((s, i) => <p key={i}>{s}</p>)
const ornaments = ['✧', '❧', '✦', '❦']
function Page({ context, pageNo }) {
  const { g, pages, volume, book, go, tab, progress, mark } = context
  const page = pages[pageNo]
  const paper = useRef(null)
  const [more, showMore] = useState(false)
  useEffect(() => {
    const el = paper.current
    if (!el) return
    const update = () => showMore(el.scrollTop + el.clientHeight < el.scrollHeight - 7)
    const observer = new ResizeObserver(update)
    observer.observe(el)
    for (const child of el.children) observer.observe(child)
    el.addEventListener('scroll', update, { passive: true })
    update()
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', update)
    }
  }, [pageNo, context.g.prefs.printSize])
  const part = page.part,
    chapter = book.chapters[page.chapter]
  const number = pageNo + 1
  const key = stepKey(volume.slug, page.chapter)
  const record = g.live.entries[key] || {}
  const bookmark = progress.marks.includes(pageNo)
  function toggle(i) {
    const before = record.checked || []
    const checked = before.includes(i) ? before.filter((k) => k !== i) : [...before, i]
    g.live.save(key, { ...record, checked, at: g.live.now })
    g.audio.sound('ting', 0.23)
  }
  if (page.kind === 'cover')
    return (
      <div className="pustaka-page pustaka-front">
        <button aria-label={'Open ' + volume.title} onClick={() => go(context.spread ? 2 : 1)}>
          <Jacket volume={volume} />
        </button>
      </div>
    )
  const isPractice = page.kind === 'practice'
  const content = () => {
    switch (page.kind) {
      case 'contents':
        return (
          <>
            <h3>{book.subtitle}</h3>
            <p className="pustaka-dedication">{book.dedication}</p>
            <nav className="pustaka-chapters" aria-label="Contents">
              {book.chapters.map((c, i) => (
                <button type="button" key={i} onClick={() => go(pageOf(i))}>
                  <span>{i + 1}.</span>
                  <span>{c.title}</span>
                  <i />
                  {pageOf(i) + 1}
                </button>
              ))}
            </nav>
            <button className="pustaka-paper-link" onClick={() => go(2)}>
              <BookOpen /> Start reading
            </button>
          </>
        )
      case 'letter':
        return (
          <>
            {part === 0 && (
              <>
                <span className="pustaka-small">Seremban, Negeri Sembilan</span>
                <h3>A letter to you</h3>
              </>
            )}
            {paragraph(page.body)}
            {part === 1 && <div className="pustaka-sign">Your friend on the eighth floor</div>}
          </>
        )
      case 'chapter':
        return (
          <>
            {part === 0 && (
              <>
                <span className="pustaka-small">Chapter {page.chapter + 1}</span>
                <h3>{page.title}</h3>
              </>
            )}
            <div className={part === 0 ? 'pustaka-opening' : ''}>{paragraph(page.body)}</div>
            {part === 2 && (
              <div className="pustaka-flower" aria-hidden="true">
                {ornaments[page.chapter % 4]}
              </div>
            )}
          </>
        )
      case 'practice':
        return (
          <div className="pustaka-exercise">
            <span className="pustaka-small">Fieldwork · Chapter {page.chapter + 1}</span>
            <h3>{chapter.exercise}</h3>
            <div className="pustaka-list">
              {chapter.steps.map((s, i) => (
                <label key={s}>
                  <input
                    type="checkbox"
                    checked={record.checked?.includes(i) || false}
                    onChange={() => toggle(i)}
                  />
                  <span>{s}</span>
                </label>
              ))}
            </div>
            <button
              type="button"
              className="pustaka-prompt"
              aria-label={record.text ? 'Read my answer' : 'Write my answer'}
              aria-description={chapter.prompt}
              onClick={() => tab('write', pageNo)}
            >
              <em>{chapter.prompt}</em>
              <span>
                <PencilLine />
                {record.text ? 'Read my answer' : 'Write my answer'}
              </span>
            </button>
            {volume.slug === 'niaga' && page.chapter === 0 && (
              <button className="pustaka-paper-link" onClick={() => g.open('packs')}>
                Try this with my stock <ArrowRight />
              </button>
            )}
          </div>
        )
      case 'end':
        return (
          <>
            <div
              className="pustaka-final-art"
              style={{ backgroundImage: 'url(/books/' + volume.slug + '.webp)' }}
            />
            {paragraph(page.body)}
            <div className="pustaka-flower" aria-hidden="true">
              ❧
            </div>
          </>
        )
      case 'after':
        return <Afterword {...context} />
    }
  }
  return (
    <article
      className={'pustaka-page ' + (pageNo % 2 ? 'right' : 'left') + ' kind-' + page.kind}
      aria-label={'Page ' + number}
    >
      <header>
        <span>
          {chapter && part !== 0 ? 'Chapter ' + (page.chapter + 1) + ' · ' + chapter.title : book.title}
        </span>
        <button
          type="button"
          className={'pustaka-ribbon ' + (bookmark ? 'marked' : '')}
          aria-pressed={bookmark}
          aria-label={(bookmark ? 'Remove bookmark from' : 'Bookmark') + ' page ' + number}
          onClick={() => {
            mark({
              ...progress,
              marks: bookmark
                ? progress.marks.filter((n) => n !== pageNo)
                : [...progress.marks, pageNo].sort((a, b) => a - b),
            })
            g.audio.sound('halaman', 0.3)
          }}
        >
          {bookmark ? <BookmarkCheck /> : <Bookmark />}
        </button>
      </header>
      <div ref={paper} tabIndex={0} className={'pustaka-copy' + (isPractice ? ' practice' : '')}>
        {content()}
      </div>
      <footer>
        {more ? (
          <button
            className="pustaka-more"
            onClick={() =>
              paper.current.scrollBy({
                top: paper.current.clientHeight * 0.77,
                behavior: g.gentle ? 'instant' : 'smooth',
              })
            }
          >
            Continue on page {number} ↓
          </button>
        ) : (
          <>
            <span />
            <b>{number}</b>
            <span />
          </>
        )}
      </footer>
    </article>
  )
}

function ReaderDrawer({ context, mode, at, exit }) {
  const { g, pages, volume, book, go, progress } = context
  const [query, setQuery] = useState('')
  const matches = findPages(pages, query)
  const page = pages[at]
  const practice = page.kind === 'practice'
  const slot = practice ? stepKey(volume.slug, page.chapter) : 'margin:' + volume.slug + '_' + at
  const record = g.live.entries[slot]
  const [draft, write] = useState(record?.text || '')
  const [discard, ask] = useState(false)
  const editing = mode === 'write'
  const close = () => {
    if (editing && draft !== (record?.text || '')) {
      ask(true)
      return
    }
    exit()
  }
  useEffect(() => {
    context.guard.current = close
    return () => {
      context.guard.current = null
    }
  })
  const submit = () => {
    g.live.save(slot, { ...record, at: g.live.now, text: draft.trim() })
    g.audio.sound('halaman', 0.42)
    exit()
  }
  const notes = pages.flatMap((p, i) => {
    const k = p.kind === 'practice' ? stepKey(volume.slug, p.chapter) : 'margin:' + volume.slug + '_' + i
    const text = g.live.entries[k]?.text
    return text ? [{ i, text }] : []
  })
  return (
    <section className="pustaka-drawer" aria-label={editing ? 'My notes' : 'Search this book'}>
      <div className="hq-inline spread">
        <h3>{editing ? 'My notes · p. ' + (at + 1) : 'Search this book'}</h3>
        <Icon label="Back to reading" onClick={close}>
          <X />
        </Icon>
      </div>
      {editing ? (
        <>
          <p>{practice ? book.chapters[page.chapter].prompt : page.title}</p>
          <textarea
            autoFocus
            aria-label="Write a note"
            value={draft}
            onChange={(e) => {
              ask(false)
              write(e.target.value)
            }}
            maxLength={1500}
            rows={7}
            placeholder="What’s on your mind?"
          />
          <small>
            Only your account can see your notes. Leave out customer details, passwords and account numbers.
          </small>
          {discard && <p role="alert">Your note has unsaved changes. Discard them?</p>}
          <div className="hq-inline">
            <Press primary onClick={submit}>
              <Check /> Save note
            </Press>
            {discard && <Press onClick={exit}>Discard changes</Press>}
          </div>
        </>
      ) : (
        <>
          <input
            type="search"
            autoFocus
            value={query}
            aria-label="Search text"
            placeholder="Search for a word or phrase"
            onChange={(e) => setQuery(e.target.value)}
          />
          {query.trim() ? (
            <>
              <small>
                {matches.length
                  ? matches.length + (matches.length === 1 ? ' page found' : ' pages found')
                  : 'No matches. Try another word.'}
              </small>
              {matches.map((hit) => (
                <button key={hit.i} onClick={() => go(hit.i)}>
                  <b>
                    p. {hit.i + 1} · {hit.title}
                  </b>
                  <small>{hit.excerpt}</small>
                </button>
              ))}
            </>
          ) : (
            <>
              {!!progress.marks.length && (
                <>
                  <h3>Bookmarks</h3>
                  <div className="hq-inline">
                    {progress.marks.map((i) => (
                      <Press key={i} onClick={() => go(i)}>
                        <BookmarkCheck />
                        p. {i + 1}
                      </Press>
                    ))}
                  </div>
                </>
              )}
              <h3>Contents</h3>
              {book.chapters.map((c, i) => (
                <div key={i}>
                  <button type="button" onClick={() => go(pageOf(i))}>
                    {i + 1}. {c.title}
                  </button>
                  <button type="button" onClick={() => go(pageOf(i) + 3)}>
                    Practice <ChevronRight />
                  </button>
                </div>
              ))}
              <h3>My notes</h3>
              {!notes.length && <p>Use the pencil to add a note to any page.</p>}
              {notes.map(({ i, text }) => (
                <button type="button" key={i} onClick={() => context.tab('write', i)}>
                  <b>
                    p. {i + 1} · {pages[i].title}
                  </b>
                  <small>{text.slice(0, 145)}</small>
                </button>
              ))}
            </>
          )}
        </>
      )}
    </section>
  )
}
const canSpread = () => window.innerWidth >= 880 && window.innerHeight >= 555
const baseProgress = { page: 0, marks: [], finished: false }
const sizes = [16, 18, 21, 24]
function Reader({ g, volume, book, shelf, guard }) {
  const slot = volumeKey(volume.slug)
  const pages = useMemo(() => indexBook(book), [book])
  const progress = g.live.entries[slot] || baseProgress
  const [page, setPage] = useState(progress.page)
  const [turn, setTurn] = useState(1)
  const [spread, setSpread] = useState(canSpread)
  const [drawer, show] = useState(null)
  const [tools, setTools] = useState(false)
  const [side, pickSide] = useState(false)
  const [active, setActive] = useState(null)
  const wrap = useRef(null),
    touch = useRef(null)
  const lastPageSound = useRef(-Infinity)
  const offset = spread ? page - (page % 2) : page
  const span = spread ? 2 : 1
  const size = sizes.includes(g.prefs.printSize) ? g.prefs.printSize : 18
  const night = !!g.prefs.inkNight
  const save = (next) => g.live.save(slot, { ...next, at: g.live.now })
  const go = (i, slider = false) => {
    if (i < 0 || i >= pageCount) return
    show(null)
    setTools(false)
    pickSide(false)
    setTurn(i < page ? -1 : 1)
    setPage(i)
    save({ ...progress, page: i })
    if (!slider || performance.now() - lastPageSound.current > 270) {
      lastPageSound.current = performance.now()
      g.audio.sound('halaman', 0.5)
    }
    if (drawer || (!slider && offset === (spread ? i - (i % 2) : i))) setActive(i)
  }
  const tab = (mode, at = offset) => {
    pickSide(false)
    setTools(false)
    show({ mode, at })
  }
  useEffect(() => {
    if (active === null || drawer) return
    const visiblePages = wrap.current?.querySelectorAll('.pustaka-page')
    const target = visiblePages?.[active - offset]?.querySelector('.pustaka-copy')
    if (target) {
      target.scrollTop = 0
      target.focus({ preventScroll: true })
    }
    setActive(null)
  }, [active, drawer, offset])
  useEffect(() => {
    const resize = () => setSpread(canSpread())
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  useEffect(() => {
    const key = (e) => {
      if (drawer || e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return
      const next = { ArrowLeft: offset - span, ArrowRight: offset + span, Home: 0, End: pageCount - 1 }[e.key]
      if (Number.isInteger(next)) {
        e.preventDefault()
        go(next)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const context = { g, book, volume, go, tab, progress, mark: save, spread, pages, shelf, guard }
  const move = (direction) => go(offset + direction * span)
  const startSwipe = (e) => {
    if (e.touches.length !== 1 || e.target.closest('input,button,a,label')) {
      touch.current = null
      return
    }
    const { clientX: x, clientY: y } = e.touches[0]
    touch.current = { x, y }
  }
  const swipe = (e) => {
    if (!touch.current || e.touches.length || !e.changedTouches.length) return
    const p = touch.current
    touch.current = null
    const dx = e.changedTouches[0].clientX - p.x,
      dy = e.changedTouches[0].clientY - p.y
    if (Math.abs(dx) > 58 && Math.abs(dx) > Math.abs(dy) * 1.8) move(dx < 0 ? 1 : -1)
  }
  const jumpInput = (e) => go(Number(e.target.value) - 1, true)
  const { live } = g
  const syncLabel = live.volatile
    ? 'Unable to save on this device'
    : live.disconnected
      ? 'Offline'
      : live.saving
        ? 'Saving…'
        : live.pending
          ? 'Waiting to sync'
          : live.at
            ? 'Saved'
            : 'Connecting…'
  return (
    <div
      className={
        'pustaka-reader' +
        (night ? ' night' : '') +
        (spread ? ' spread' : ' single') +
        (g.gentle ? ' gentle' : '')
      }
      style={{ '--print-size': size + 'px' }}
    >
      <div className="pustaka-bar" inert={!!drawer}>
        <Icon label="Back to the shelf" onClick={shelf}>
          <LibraryBig />
        </Icon>
        <span className="pustaka-name">
          <b>{volume.title}</b>
          <small>{volume.subject}</small>
        </span>
        <Icon label="Search, bookmarks and contents" onClick={() => tab('contents')}>
          <Search />
        </Icon>
        <Icon
          label="Write a note"
          aria-pressed={side}
          onClick={() => {
            setTools(false)
            if (spread) pickSide(!side)
            else tab('write')
          }}
        >
          <PencilLine />
        </Icon>
        <Icon
          label="Text size and paper colour"
          aria-pressed={tools}
          onClick={() => {
            pickSide(false)
            setTools(!tools)
          }}
        >
          <Type />
        </Icon>
      </div>
      {tools && (
        <div className="pustaka-options">
          <button onClick={() => g.adjust({ inkNight: !night })}>
            {night ? <Sun /> : <Moon />}
            {night ? 'Light paper' : 'Dark paper'}
          </button>
          {sizes.map((n) => (
            <button
              key={n}
              aria-label={'Text size ' + n}
              aria-pressed={n === size}
              style={{ fontSize: n }}
              onClick={() => g.adjust({ printSize: n })}
            >
              A
            </button>
          ))}
          <Icon label="Close options" onClick={() => setTools(false)}>
            <X />
          </Icon>
        </div>
      )}
      {side && (
        <div className="pustaka-options">
          <span>Add a note to</span>
          {[offset, offset + 1].map((i) => (
            <button key={i} onClick={() => tab('write', i)}>
              p. {i + 1}
            </button>
          ))}
          <Icon label="Close options" onClick={() => pickSide(false)}>
            <X />
          </Icon>
        </div>
      )}
      <div
        className="pustaka-binding"
        ref={wrap}
        inert={!!drawer}
        onTouchStart={startSwipe}
        onTouchEnd={swipe}
        onTouchCancel={() => {
          touch.current = null
        }}
      >
        <div className={'pustaka-leaves ' + (turn === 1 ? 'forward' : 'back')} key={offset}>
          <Page context={context} pageNo={offset} />
          {spread && <Page context={context} pageNo={offset + 1} />}
        </div>
      </div>
      <div className="pustaka-controls" inert={!!drawer}>
        <Icon label="Previous page" onClick={() => move(-1)} disabled={!offset}>
          <ArrowLeft />
        </Icon>
        <div>
          <div className="pustaka-position">
            <span aria-live="polite">
              {offset + 1}
              {spread ? '–' + (offset + 2) : ''} / {pageCount}
            </span>
            <div role="img" title={syncLabel} aria-label={syncLabel}>
              {live.volatile || live.disconnected ? (
                <CloudOff />
              ) : live.pending || live.saving || !live.at ? (
                <LoaderCircle className={live.saving || !live.at ? 'spin' : ''} />
              ) : (
                <CloudCheck />
              )}
            </div>
          </div>
          <input
            aria-label="Choose a page"
            type="range"
            min={1}
            max={pageCount}
            step={1}
            value={page + 1}
            onChange={jumpInput}
          />
        </div>
        {offset + span < pageCount ? (
          <Icon label="Next page" onClick={() => move(1)}>
            <ArrowRight />
          </Icon>
        ) : (
          <Icon label="Read again" onClick={() => go(0)}>
            <RotateCcw />
          </Icon>
        )}
      </div>
      {drawer && (
        <ReaderDrawer
          key={drawer.mode + drawer.at}
          context={context}
          mode={drawer.mode}
          at={drawer.at}
          exit={() => show(null)}
        />
      )}
    </div>
  )
}

export default function Library({ g }) {
  const [volume, choose] = useState(null)
  const [book, read] = useState(null)
  const [error, fail] = useState(false)
  const [attempt, retry] = useState(0)
  const cache = useRef(new Map())
  const guard = g.closeGuard
  const lastPick = useRef(null)
  useEffect(() => {
    if (!volume) lastPick.current?.focus({ preventScroll: true })
  }, [volume])
  const shelf = () => {
    choose(null)
    read(null)
    fail(false)
  }
  const pick = (v) => {
    lastPick.current = document.activeElement
    g.move()
    const chair = stations(8, 'sofa')[2]
    g.w.near(chair, 'baca', { seat: true, chime: 'kerusi' })
    g.audio.sound('halaman', 0.5)
    choose(v)
    fail(false)
  }
  useEffect(() => {
    if (!volume) return
    const slug = volume.slug
    const existing = cache.current.get(slug)
    if (existing) {
      read(existing)
      return
    }
    const controller = new AbortController()
    let active = true
    const timeout = setTimeout(() => controller.abort(), 15000)
    const fetchVolume = async () => {
      try {
        const { data, error } = await supabase
          .from('mr_rar_office_books')
          .select('book,edition')
          .eq('user_id', g.userId)
          .eq('slug', slug)
          .abortSignal(controller.signal)
          .maybeSingle()
        if (!active) return
        if (error || !validVolume(data?.book, slug)) {
          fail(true)
          return
        }
        cache.current.set(slug, data.book)
        read(data.book)
      } catch {
        if (active) fail(true)
      } finally {
        clearTimeout(timeout)
      }
    }
    void fetchVolume()
    return () => {
      active = false
      clearTimeout(timeout)
      controller.abort()
    }
  }, [volume, g.userId, attempt])
  if (!volume) return <Shelves g={g} pick={pick} />
  if (book) return <Reader g={g} book={book} volume={volume} shelf={shelf} guard={guard} />
  return (
    <div className="pustaka-fetch">
      <Jacket volume={volume} />
      {error ? (
        <>
          <h3>This book couldn’t be opened</h3>
          <p>Check your connection and sign in with the account that owns this collection.</p>
          <Press
            primary
            onClick={() => {
              fail(false)
              retry(attempt + 1)
            }}
          >
            Try again
          </Press>
        </>
      ) : (
        <p role="status">
          <LoaderCircle className="spin" /> Opening your book…
        </p>
      )}
      <Press onClick={shelf}>Back to the shelf</Press>
    </div>
  )
}
