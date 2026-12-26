import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeftRight,
  Boxes,
  ChartSpline,
  ChevronRight,
  CircleDollarSign,
  Command,
  Ellipsis,
  Gem,
  History,
  LayoutGrid,
  Leaf,
  LogOut,
  PackagePlus,
  PanelLeft,
  RefreshCw,
  Search,
  Settings2,
  TicketCheck,
  Building2,
} from 'lucide-react'
import { Dialog, IconButton } from './ui.jsx'
import Appearance from './Appearance.jsx'
import { WORKSPACES, WORKSPACE_NAVIGATION } from '../lib/business-workspaces.js'
import { formatQuantity } from '../lib/format.js'

const icons = {
  dashboard: LayoutGrid,
  inventory: Boxes,
  sale: TicketCheck,
  gems: Gem,
  purchases: PackagePlus,
  farming: Leaf,
  operations: ArrowLeftRight,
  expenses: CircleDollarSign,
  history: History,
  settings: Settings2,
  office: Building2,
}
const office = { id: 'office', label: 'MR/RAR Office', mobileLabel: 'MR/RAR Office' }
const scopeLabel = { all: 'All business', rar: 'Run a Restaurant', mr: 'My Restaurant' }
const navFor = (ws) =>
  WORKSPACE_NAVIGATION[ws].map((item) => ({
    ...item,
    label:
      {
        sale: 'Record sale',
        history: 'History',
        inventory: 'Inventory',
        settings: 'Prices & setup',
        operations: 'Purchases & trades',
        farming: 'Farming',
      }[item.id] || item.label,
    ws,
    icon: icons[item.id] || ChartSpline,
  }))

function WorkspaceSwitcher({ workspace, onChange }) {
  return (
    <div className="workspace-switcher" role="group" aria-label="Business workspace">
      {WORKSPACES.map((s) => (
        <button
          type="button"
          aria-pressed={workspace === s.id}
          title={scopeLabel[s.id]}
          key={s.id}
          onClick={() => onChange(s.id)}
        >
          {s.shortLabel}
        </button>
      ))}
    </div>
  )
}

function Finder({ data, workspace, go, close }) {
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const needle = query.trim().toLowerCase()
  const matches = useMemo(() => {
    const pages = [workspace, ...Object.keys(scopeLabel).filter((ws) => ws !== workspace)].flatMap(navFor)
    pages.splice(navFor(workspace).length, 0, { ...office, icon: Building2, ws: workspace })
    const choices = !needle
      ? pages.slice(0, 9)
      : pages.filter((p) => `${p.ws} ${p.label} ${scopeLabel[p.ws]} ${p.id}`.toLowerCase().includes(needle))
    if (needle) {
      for (const ws of ['rar', 'mr']) {
        const rows = ws === 'rar' ? data.items : data.mr.items.filter((r) => !r.is_archived)
        for (const row of rows) {
          const terms = [row.name, ...(row.aliases || [])].join(' ').toLowerCase()
          if (!terms.includes(needle)) continue
          choices.push({
            ws,
            id: 'inventory',
            label: row.name,
            quantity: formatQuantity(row.stock ?? row.current_quantity),
            icon: Boxes,
          })
        }
      }
    }
    return choices.slice(0, 40)
  }, [needle, workspace, data])
  const choose = (entry) => {
    if (!entry) return
    close()
    go(entry.id, entry.ws, entry.quantity != null ? entry.label : '')
  }
  const results = useRef()
  useEffect(() => {
    results.current?.children[index]?.scrollIntoView({ block: 'nearest' })
  }, [index])
  return (
    <Dialog open title="Search your workspace" className="finder" onClose={close}>
      <div className="search-input">
        <Search size={18} />
        <input
          data-focus
          aria-label="Find a page or stock item"
          placeholder="Find a page or stock item…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setIndex(0)
          }}
          role="combobox"
          aria-autocomplete="list"
          aria-controls="finder-results"
          aria-expanded="true"
          aria-activedescendant={matches.length ? `choice-${index}` : undefined}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Enter') {
              // Closing the native dialog restores focus immediately. Suppress
              // the default click on the button that originally opened it.
              e.preventDefault()
              choose(matches[index])
            }
            if (matches.length && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
              e.preventDefault()
              setIndex((index + (e.key === 'ArrowUp' ? -1 : 1) + matches.length) % matches.length)
            }
          }}
        />
      </div>
      <div className="finder-results" role="listbox" id="finder-results" aria-label="Results" ref={results}>
        {matches.map(({ ws, label, icon: Icon, quantity }, i) => (
          <button
            key={i}
            role="option"
            aria-selected={i === index}
            onClick={() => choose(matches[i])}
            id={`choice-${i}`}
          >
            <Icon size={18} />
            <span>{label}</span>
            <small>
              {quantity != null && `${quantity} · `}
              {ws === 'all' ? 'All' : ws.toUpperCase()}
            </small>
          </button>
        ))}
      </div>
      {!matches.length && <p role="status">No matches. Try an item name or alias.</p>}
    </Dialog>
  )
}

export default function Shell({
  workspace,
  data,
  onWorkspaceChange,
  activePage,
  onNavigate,
  user,
  onSignOut,
  refreshing,
  onRefresh,
  children,
}) {
  const [panel, setPanel] = useState(null)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('tracker-rail') === 'small')
  const nav = navFor(workspace)
  const isOffice = activePage === 'office'
  const current = isOffice ? office : nav.find((e) => e.id === activePage) || nav[0]
  const mobile = [...nav.filter((e) => e.mobileLabel).slice(0, 3), office]
  const previousScroll = useRef(0)
  const officeButton = useRef()
  const wasOffice = useRef(false)
  const close = () => setPanel(null)
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'instant' })
  const switchWorkspace = (ws) => {
    onWorkspaceChange(ws)
    close()
    scrollToTop()
  }
  const go = (id, ws, query) => {
    if (id === 'office') {
      previousScroll.current = window.scrollY
      officeButton.current = document.activeElement
    }
    close()
    onNavigate(id, ws, query)
    scrollToTop()
  }

  useEffect(() => {
    if (wasOffice.current && !isOffice) {
      window.scrollTo({ top: previousScroll.current, behavior: 'instant' })
      officeButton.current?.focus({ preventScroll: true })
    }
    wasOffice.current = isOffice
    document.title = isOffice
      ? 'MR/RAR Office · Seremban'
      : `${current.label} · ${scopeLabel[workspace]} · RAR + MR`
  }, [isOffice, workspace, current.label])
  useEffect(() => {
    const key = (event) => {
      if (isOffice || document.querySelector('dialog[open]')) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPanel('find')
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [isOffice])
  const initials = user.email?.[0]?.toUpperCase() || 'R'
  const switcher = <WorkspaceSwitcher workspace={workspace} onChange={switchWorkspace} />
  const links = nav.map(({ id, label, icon: Icon }) => (
    <button
      key={id}
      aria-current={id === current.id ? 'page' : undefined}
      className="rail-link"
      title={label}
      aria-label={label}
      onClick={() => go(id)}
    >
      <Icon size={19} />
      <span>{label}</span>
    </button>
  ))
  const tools = (
    <>
      <IconButton label="Search" onClick={() => setPanel('find')}>
        <Search size={19} />
      </IconButton>
      {activePage === 'dashboard' && (
        <IconButton label="Refresh balances" disabled={refreshing} onClick={onRefresh}>
          <RefreshCw className={refreshing ? 'spin' : ''} size={17} />
        </IconButton>
      )}
      <Appearance />
    </>
  )
  const account = (
    <button aria-label="Account" className="rail-account" onClick={() => setPanel('account')}>
      <i>{initials}</i>
      <span>
        Owner<small>Private workspace</small>
      </span>
      <Ellipsis size={18} />
    </button>
  )
  return (
    <div
      className={`app-shell ${collapsed ? 'is-narrow' : ''} ${isOffice ? 'in-office' : ''}`}
      data-scope={workspace}
    >
      {!isOffice && (
        <>
          <a href="#content" className="skip-link">
            Skip to content
          </a>
          <aside className="rail">
            <header>
              <img src="/favicon.svg" width="36" height="36" alt="" />
              <div>
                RAR <b>+</b> MR<small>Business Tracker</small>
              </div>
              <IconButton
                label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                onClick={() => {
                  setCollapsed(!collapsed)
                  localStorage.setItem('tracker-rail', collapsed ? 'full' : 'small')
                }}
              >
                <PanelLeft size={17} />
              </IconButton>
            </header>
            <button
              className="rail-search"
              aria-label="Search workspace"
              title="Search workspace"
              onClick={() => setPanel('find')}
            >
              <Search size={17} />
              <span>Search</span>
              <kbd>
                <Command size={12} /> K
              </kbd>
            </button>
            {switcher}
            <nav aria-label={`${scopeLabel[workspace]} navigation`}>
              <p className="rail-caption">{scopeLabel[workspace]}</p>
              {links}
            </nav>
            <button
              className="office-pass"
              aria-label={office.label}
              title={office.label}
              onClick={() => go('office')}
            >
              <span>
                <Building2 size={18} />
                <b>{office.label}</b>
                <ChevronRight size={15} />
              </span>
              <i aria-hidden="true" />
            </button>
            <footer>
              <Appearance wide />
              {account}
            </footer>
          </aside>
          <div className="mobile-workspace-bar">
            <img src="/favicon.svg" width="31" height="31" alt="RAR + MR" />
            {switcher}
            <div>{tools}</div>
          </div>
          <nav className="bottom-nav" aria-label="Mobile navigation">
            {mobile.map(({ id, mobileLabel }) => {
              const Icon = icons[id]
              return (
                <button
                  key={id}
                  aria-current={id === current.id ? 'page' : undefined}
                  aria-label={id === 'office' ? office.label : mobileLabel}
                  onClick={() => go(id)}
                >
                  <Icon size={20} />
                  {mobileLabel}
                </button>
              )
            })}
            <button aria-expanded={panel === 'more'} onClick={() => setPanel('more')}>
              <Ellipsis size={20} />
              More
            </button>
          </nav>
        </>
      )}
      <main id="content" className="page-content">
        {children}
      </main>
      {panel === 'find' && <Finder workspace={workspace} data={data} go={go} close={close} />}
      <Dialog open={panel === 'more'} title={scopeLabel[workspace]} onClose={close}>
        <nav className="more-links">
          {links}
          <button className="rail-link" onClick={() => go('office')}>
            <Building2 size={18} />
            {office.label}
          </button>
        </nav>
        {account}
      </Dialog>
      <Dialog open={panel === 'account'} onClose={close} title="Your workspace" description={user.email}>
        <div className="more-links">
          <button
            className="rail-link"
            onClick={() => {
              close()
              onSignOut()
            }}
          >
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </Dialog>
    </div>
  )
}
