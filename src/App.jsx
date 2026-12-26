import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Info, RefreshCw, X } from 'lucide-react'
import AuthPage from './components/AuthPage.jsx'
import Shell from './components/Shell.jsx'
import { Button, Card, LoadingScreen } from './components/ui.jsx'
import { DEFAULT_PLATFORMS, INITIAL_ITEMS } from './lib/constants.js'
import { WORKSPACE_NAVIGATION } from './lib/business-workspaces.js'
import { readableError, supabase } from './lib/supabase.js'
import { selectAllRows } from './lib/supabase-pagination.js'

const Office = lazy(() => import('./office/Office.jsx'))
const Expenses = lazy(() => import('./pages/Expenses.jsx'))
const AllBusinessHistory = lazy(() => import('./pages/AllBusinessHistory.jsx'))
const Farming = lazy(() => import('./pages/Farming.jsx'))
const Gems = lazy(() => import('./pages/Gems.jsx'))
const Inventory = lazy(() => import('./pages/Inventory.jsx'))
const MRHistory = lazy(() => import('./pages/MRHistory.jsx'))
const MRInventory = lazy(() => import('./pages/MRInventory.jsx'))
const MROperations = lazy(() => import('./pages/MROperations.jsx'))
const MRSale = lazy(() => import('./pages/MRSale.jsx'))
const MRSettings = lazy(() => import('./pages/MRSettings.jsx'))
const Purchases = lazy(() => import('./pages/Purchases.jsx'))
const RecordSale = lazy(() => import('./pages/RecordSale.jsx'))
const SalesHistory = lazy(() => import('./pages/SalesHistory.jsx'))
const Settings = lazy(() => import('./pages/Settings.jsx'))
const UnifiedDashboard = lazy(() => import('./pages/UnifiedDashboard.jsx'))

const emptyData = {
  items: [],
  platforms: [],
  sales: [],
  saleItems: [],
  inventoryEvents: [],
  businessExpenses: [],
  farmConfig: null,
  mr: {
    items: [],
    setFamilies: [],
    setStock: [],
    sales: [],
    saleItems: [],
    inventoryEvents: [],
    itemPrices: [],
  },
}

export default function App() {
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [dataLoading, setDataLoading] = useState(false)
  const [data, setData] = useState(emptyData)
  const [appError, setAppError] = useState(null)
  const [workspace, setWorkspace] = useState(() => {
    const saved = localStorage.getItem('business-workspace')
    return ['all', 'rar', 'mr'].includes(saved) ? saved : 'all'
  })
  const [activePages, setActivePages] = useState(() => ({
    all: localStorage.getItem('business-active-page-all') || 'dashboard',
    rar: localStorage.getItem('rar-active-page') || 'dashboard',
    mr: localStorage.getItem('business-active-page-mr') || 'dashboard',
  }))
  const [toast, setToast] = useState(null)
  const [officeOpen, setOfficeOpen] = useState(() => location.hash === '#office')
  const officeOwner = useRef(null)
  const [stockQuery, setStockQuery] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const toastTimer = useRef(null)
  const loadVersion = useRef(0)
  const defaultsInFlight = useRef(new Map())

  const notify = useCallback((type, message) => {
    window.clearTimeout(toastTimer.current)
    setToast({ type, message })
    toastTimer.current = window.setTimeout(() => setToast(null), type === 'error' ? 8_000 : 4_500)
  }, [])

  const ensureDefaults = useCallback(async (userId) => {
    if (defaultsInFlight.current.has(userId)) return defaultsInFlight.current.get(userId)

    const setup = (async () => {
      const { error } = await supabase.rpc('rar_ensure_defaults', {
        p_items: INITIAL_ITEMS,
        p_platforms: DEFAULT_PLATFORMS,
      })
      if (error) throw new Error(`Private tracker setup failed: ${readableError(error)}`)
    })()

    defaultsInFlight.current.set(userId, setup)
    try {
      await setup
    } catch (error) {
      defaultsInFlight.current.delete(userId)
      throw error
    }
  }, [])

  const loadBusinessData = useCallback(
    async (userId, { quiet = false } = {}) => {
      const version = ++loadVersion.current
      if (!quiet) setDataLoading(true)
      else setRefreshing(true)
      if (!quiet) setAppError(null)
      try {
        await ensureDefaults(userId)

        const requests = await Promise.all([
          supabase.from('rar_items').select('*').order('name'),
          supabase.from('rar_platforms').select('*').order('name'),
          selectAllRows(() => supabase.from('rar_sales').select('*').order('sold_at', { ascending: false })),
          selectAllRows(() =>
            supabase.from('rar_sale_items').select('*').order('created_at', { ascending: false })
          ),
          selectAllRows(() =>
            supabase.from('rar_inventory_events').select('*').order('event_at', { ascending: false })
          ),
          supabase.from('rar_farm_config').select('*').maybeSingle(),
          supabase.from('mr_items').select('*').order('category').order('name'),
          supabase.from('mr_set_families').select('*').order('name'),
          supabase.from('mr_set_stock_summary').select('*').order('name'),
          selectAllRows(() => supabase.from('mr_sales').select('*').order('sold_at', { ascending: false })),
          selectAllRows(() =>
            supabase.from('mr_sale_items').select('*').order('created_at', { ascending: false })
          ),
          selectAllRows(() =>
            supabase.from('mr_inventory_events').select('*').order('event_at', { ascending: false })
          ),
          supabase.from('mr_item_prices').select('*').order('updated_at', { ascending: false }),
          selectAllRows(() =>
            supabase.from('business_expenses').select('*').order('incurred_at', { ascending: false })
          ),
        ])
        const firstError = requests.find((response) => response.error)?.error
        if (firstError) throw firstError
        if (version !== loadVersion.current) return

        setAppError(null)
        setData({
          items: requests[0].data || [],
          platforms: requests[1].data || [],
          sales: requests[2].data || [],
          saleItems: requests[3].data || [],
          inventoryEvents: requests[4].data || [],
          businessExpenses: requests[13].data || [],
          farmConfig: requests[5].data || null,
          mr: {
            items: requests[6].data || [],
            setFamilies: requests[7].data || [],
            setStock: requests[8].data || [],
            sales: requests[9].data || [],
            saleItems: requests[10].data || [],
            inventoryEvents: requests[11].data || [],
            itemPrices: requests[12].data || [],
          },
        })
      } catch (error) {
        if (version !== loadVersion.current) return
        if (quiet) notify('error', 'Couldn’t refresh the tracker. You’re seeing the last saved figures.')
        else setAppError(readableError(error, 'Your business data could not be loaded.'))
      } finally {
        if (version === loadVersion.current) {
          setDataLoading(false)
          setRefreshing(false)
        }
      }
    },
    [ensureDefaults, notify]
  )

  useEffect(() => {
    let mounted = true
    let currentUser
    let receivedEvent = false
    let pendingLoad
    const accept = (next) => {
      if (!mounted) return
      setSession(next)
      setAuthLoading(false)
      const id = next?.user?.id ?? null
      // Token refreshes and tab focus must not clear unsaved work.
      if (currentUser === id) return
      currentUser = id
      window.clearTimeout(pendingLoad)
      loadVersion.current += 1
      defaultsInFlight.current.clear()
      setData(emptyData)
      setAppError(null)
      setToast(null)
      setStockQuery('')
      setOfficeOpen(location.hash === '#office')
      setRefreshing(false)
      setDataLoading(Boolean(id))
      if (id) pendingLoad = window.setTimeout(() => loadBusinessData(id), 0)
    }
    supabase.auth.getSession().then(({ data: authData, error }) => {
      if (!mounted || receivedEvent) return
      accept(authData?.session || null)
      if (error) notify('error', readableError(error, 'Your saved session could not be restored.'))
    })

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      receivedEvent = true
      accept(nextSession)
    })

    return () => {
      mounted = false
      window.clearTimeout(pendingLoad)
      subscription.subscription.unsubscribe()
      window.clearTimeout(toastTimer.current)
    }
  }, [loadBusinessData, notify])

  const authenticate = async ({ mode, email, password }) => {
    try {
      if (mode === 'signup') {
        const { data: authData, error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        if (!authData.session)
          return { ok: true, message: 'Account created. Check your email to confirm it, then sign in.' }
        return { ok: true, message: 'Account created. Your private tracker is being prepared.' }
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      return { ok: true, message: 'Signed in successfully.' }
    } catch (error) {
      return { ok: false, message: readableError(error, 'Authentication failed. Please try again.') }
    }
  }

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) notify('error', readableError(error, 'Could not sign out.'))
  }

  useEffect(() => {
    const followLink = () => setOfficeOpen(location.hash === '#office')
    window.addEventListener('hashchange', followLink)
    return () => window.removeEventListener('hashchange', followLink)
  }, [])

  // Restore current figures whether the owner used the in-game exit, a
  // related record link, or the browser's Back button. Keep draft forms mounted.
  useEffect(() => {
    const userId = session?.user.id
    if (officeOwner.current && userId === officeOwner.current && !officeOpen && !dataLoading) {
      void loadBusinessData(userId, { quiet: true })
    }
    officeOwner.current = officeOpen ? userId : null
  }, [officeOpen, session?.user.id, dataLoading, loadBusinessData])

  const leaveOffice = () => {
    setOfficeOpen(false)
    if (location.hash === '#office') history.replaceState(null, '', location.pathname + location.search)
  }
  const navigate = (page, nextWorkspace = workspace, query = '') => {
    if (page === 'office') {
      if (location.hash !== '#office') history.pushState(null, '', '#office')
      setOfficeOpen(true)
      return
    }
    leaveOffice()
    if (!WORKSPACE_NAVIGATION[nextWorkspace]) nextWorkspace = 'all'
    setStockQuery(query)
    const validPage = WORKSPACE_NAVIGATION[nextWorkspace]?.some((entry) => entry.id === page)
      ? page
      : 'dashboard'
    setWorkspace(nextWorkspace)
    setActivePages((current) => ({ ...current, [nextWorkspace]: validPage }))
    localStorage.setItem('business-workspace', nextWorkspace)
    localStorage.setItem(`business-active-page-${nextWorkspace}`, validPage)
    if (nextWorkspace === 'rar') localStorage.setItem('rar-active-page', validPage)
  }

  const switchWorkspace = (nextWorkspace) => navigate(activePages[nextWorkspace] || 'dashboard', nextWorkspace)

  const refresh = useCallback(
    () => (session ? loadBusinessData(session.user.id, { quiet: true }) : Promise.resolve()),
    [session, loadBusinessData]
  )

  if (authLoading) return <LoadingScreen label="Restoring your session…" />
  if (!session) return <AuthPage onAuthenticate={authenticate} />

  const activePage = activePages[workspace] || 'dashboard'
  const pageProps = {
    data,
    refresh,
    notify,
    user: session.user,
    onNavigate: navigate,
    stockQuery,
    onRefresh: refresh,
    refreshing,
  }
  const rarPages = {
    dashboard: <UnifiedDashboard {...pageProps} scope="rar" />,
    sale: <RecordSale {...pageProps} />,
    inventory: <Inventory {...pageProps} />,
    gems: <Gems {...pageProps} />,
    purchases: <Purchases {...pageProps} />,
    farming: <Farming {...pageProps} />,
    expenses: <Expenses {...pageProps} scope="rar" />,
    history: <SalesHistory {...pageProps} />,
    settings: <Settings {...pageProps} />,
  }
  const mrPages = {
    dashboard: <UnifiedDashboard {...pageProps} scope="mr" />,
    inventory: <MRInventory {...pageProps} />,
    sale: <MRSale {...pageProps} />,
    operations: <MROperations {...pageProps} />,
    expenses: <Expenses {...pageProps} scope="mr" />,
    history: <MRHistory {...pageProps} />,
    settings: <MRSettings {...pageProps} />,
  }
  const allPages = {
    dashboard: <UnifiedDashboard {...pageProps} scope="all" />,
    expenses: <Expenses {...pageProps} scope="all" />,
    history: <AllBusinessHistory {...pageProps} />,
  }
  const pages = workspace === 'rar' ? rarPages : workspace === 'mr' ? mrPages : allPages

  return (
    <>
      <Shell
        key={session.user.id}
        data={data}
        workspace={workspace}
        onWorkspaceChange={switchWorkspace}
        activePage={officeOpen ? 'office' : activePage}
        onNavigate={navigate}
        user={session.user}
        onSignOut={signOut}
        refreshing={refreshing}
        onRefresh={refresh}
      >
        <div hidden={officeOpen} key={`${workspace}-${activePage}`} className="page-transition">
          {dataLoading ? (
            <LoadingScreen />
          ) : appError ? (
            <Card className="error-card">
              <span>
                <AlertCircle size={24} />
              </span>
              <div>
                <h1>We couldn’t load your tracker</h1>
                <p>{appError}</p>
                <Button onClick={() => loadBusinessData(session.user.id)}>
                  <RefreshCw size={17} />
                  Try again
                </Button>
              </div>
            </Card>
          ) : (
            <Suspense fallback={<LoadingScreen label="Opening workspace…" />}>
              {pages[activePage] || pages.dashboard}
            </Suspense>
          )}
        </div>
        {officeOpen && (
          <Suspense fallback={<LoadingScreen label="Masuk pejabat…" />}>
            <Office user={session.user} data={data} onNavigate={navigate} onExit={leaveOffice} />
          </Suspense>
        )}
      </Shell>

      {toast && (
        <div className={`toast toast--${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
          <span>
            {toast.type === 'success' ? (
              <CheckCircle2 size={19} />
            ) : toast.type === 'error' ? (
              <AlertCircle size={19} />
            ) : (
              <Info size={19} />
            )}
          </span>
          <p>{toast.message}</p>
          <button aria-label="Dismiss message" onClick={() => setToast(null)}>
            <X size={17} />
          </button>
        </div>
      )}
    </>
  )
}
