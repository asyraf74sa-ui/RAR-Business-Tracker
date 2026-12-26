import { useEffect, useRef, useState } from 'react'
import { Check, ClipboardCheck, Coins, Leaf, RotateCcw, Save } from 'lucide-react'
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  SearchInput,
  SectionHeading,
  StockPill,
} from '../components/ui.jsx'
import { supabase, readableError } from '../lib/supabase.js'
import { formatQuantity, getRequestId, numbersEqual, rotateRequestId, toNumber } from '../lib/format.js'
import { StocktakeReview, useStocktake } from '../components/StocktakeReview.jsx'

function StocktakeRow({ item, value, onChange, saving }) {
  const counted = value === '' ? null : Number(value)
  const discrepancy = counted == null || Number.isNaN(counted) ? null : counted - toNumber(item.stock)

  return (
    <div className="stocktake-row">
      <div className="stocktake-row__item">
        <div className={`item-icon ${item.kind === 'currency' ? 'item-icon--gold' : ''}`}>
          {item.name.slice(0, 1).toUpperCase()}
        </div>
        <div>
          <strong>
            {item.name}
            {item.is_farm_item && (
              <span className="farm-item-badge">
                <Leaf size={12} />
                Farm
              </span>
            )}
          </strong>
          <span>
            {item.gem_value_min == null
              ? 'Gem value not set'
              : item.gem_value_min === item.gem_value_max
                ? `${formatQuantity(item.gem_value_min)} gems`
                : `${formatQuantity(item.gem_value_min)}–${formatQuantity(item.gem_value_max)} gems`}
          </span>
        </div>
      </div>
      <div className="stocktake-row__tracked">
        <small>Tracked</small>
        <StockPill value={item.stock} />
      </div>
      <label className="stocktake-row__count">
        <span>Actual count</span>
        <input
          disabled={saving}
          type="number"
          min="0"
          step="any"
          inputMode="decimal"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <div
        className={`stocktake-row__difference ${discrepancy > 0 ? 'is-positive' : discrepancy < 0 ? 'is-negative' : ''}`}
      >
        <small>Discrepancy</small>
        <strong>
          {discrepancy == null ? '—' : `${discrepancy > 0 ? '+' : ''}${formatQuantity(discrepancy)}`}
        </strong>
      </div>
    </div>
  )
}

export default function Inventory({ data, refresh, notify, stockQuery }) {
  const [search, setSearch] = useState(stockQuery || '')
  useEffect(() => setSearch(stockQuery || ''), [stockQuery])
  const matches = (item) =>
    [item.name, ...(item.aliases || [])].join(' ').toLowerCase().includes(search.trim().toLowerCase())
  const [saving, setSaving] = useState(false)
  const saveLock = useRef(false)
  const requestId = useRef(getRequestId('stocktake'))
  const physicalItems = data.items
    .filter((item) => item.kind === 'item' && matches(item))
    .sort((a, b) => a.name.localeCompare(b.name))
  const currencyItems = data.items.filter((item) => item.kind === 'currency' && matches(item))

  const { counts, setCount, resetCounts, conflicts, edited } = useStocktake(data.items, 'stock')
  const changedItems = data.items.filter((item) => {
    const counted = Number(counts[item.id])
    return (
      counts[item.id] !== '' && Number.isFinite(counted) && counted >= 0 && !numbersEqual(counted, item.stock)
    )
  })

  const saveStocktake = async () => {
    if (saveLock.current) return
    if (conflicts.length) {
      document.querySelector('.stock-review')?.scrollIntoView({ block: 'center' })
      notify('info', 'Review the changed stock before saving.')
      return
    }
    const invalid = data.items.find(
      (item) =>
        counts[item.id] === '' || !Number.isFinite(Number(counts[item.id])) || Number(counts[item.id]) < 0
    )
    if (invalid) {
      notify('error', `Enter a valid non-negative count for ${invalid.name}.`)
      return
    }
    if (changedItems.length === 0) {
      notify('info', 'All actual counts already match tracked stock.')
      return
    }

    saveLock.current = true
    setSaving(true)
    try {
      const payload = changedItems.map((item) => ({ item_id: item.id, counted_stock: Number(counts[item.id]) }))
      const { data: result, error } = await supabase.rpc('rar_reconcile_stock_batch', {
        p_counts: payload,
        p_event_at: new Date().toISOString(),
        p_notes: 'Weekly stocktake',
        p_request_id: requestId.current,
      })
      if (error) throw error

      const processed = toNumber(result)
      const duplicate = processed < 0
      if (Math.abs(processed) !== payload.length)
        throw new Error('The stocktake returned an unexpected item count.')

      if (!duplicate) {
        const { data: verified, error: verifyError } = await supabase
          .from('rar_items')
          .select('id,stock')
          .in(
            'id',
            payload.map((entry) => entry.item_id)
          )
        const matches =
          !verifyError &&
          payload.every((entry) => {
            const row = verified?.find((item) => item.id === entry.item_id)
            return row && numbersEqual(row.stock, entry.counted_stock)
          })
        if (!matches)
          throw new Error(
            'The stocktake saved, but its final balances could not be verified. Refresh before retrying.'
          )
      }

      resetCounts()
      await refresh()
      requestId.current = rotateRequestId('stocktake')
      notify(
        'success',
        duplicate
          ? 'This stocktake was already saved. Current balances were refreshed without applying it twice.'
          : `Stocktake saved atomically. ${payload.length} ${payload.length === 1 ? 'item was' : 'items were'} reconciled together.`
      )
    } catch (error) {
      await refresh()
      notify(
        'error',
        readableError(error, 'The stocktake could not be saved. No partial stocktake was applied.')
      )
    } finally {
      saveLock.current = false
      setSaving(false)
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Weekly stocktake"
        title="RAR inventory"
        description="Enter the count you can see. Only differences create inventory adjustment events."
        action={
          <Button onClick={saveStocktake} loading={saving}>
            <Save size={18} />
            Save{' '}
            {changedItems.length
              ? `${changedItems.length} change${changedItems.length === 1 ? '' : 's'}`
              : 'stocktake'}
          </Button>
        }
      />

      <Card className="stocktake-intro">
        <div className="stocktake-intro__icon">
          <ClipboardCheck size={23} />
        </div>
        <div>
          <strong>One clean inventory trail</strong>
          <p>
            Sales, purchases, farming, and gem actions already move stock. Stocktake records only the gap
            between the tracked and actual count.
          </p>
        </div>
        {edited && (
          <Button disabled={saving} variant="ghost" size="small" onClick={resetCounts}>
            <RotateCcw size={16} />
            Reset
          </Button>
        )}
      </Card>

      <StocktakeReview conflicts={conflicts} setCount={setCount} />
      <SearchInput value={search} onChange={setSearch} placeholder="Search RAR stock or aliases…" />
      <Card className="stocktake-card">
        <SectionHeading
          title="Physical items"
          description={`${physicalItems.length} item types · Gems are excluded from the unit total.`}
        />
        {physicalItems.length === 0 ? (
          <EmptyState title="No matching physical items" />
        ) : (
          <div className="stocktake-list">
            {physicalItems.map((item) => (
              <StocktakeRow
                key={item.id}
                item={item}
                saving={saving}
                value={counts[item.id] ?? ''}
                onChange={(value) => setCount(item.id, value)}
              />
            ))}
          </div>
        )}
      </Card>

      {(!search || currencyItems.length > 0) && (
        <Card className="stocktake-card stocktake-card--gems">
          <SectionHeading title="Gem wallet" description="Tracked separately from physical/item units." />
          {currencyItems.length === 0 ? (
            <EmptyState
              title="Gem wallet not found"
              description="Your Gems currency item will be created when an empty account is seeded."
              icon={Coins}
            />
          ) : (
            <div className="stocktake-list">
              {currencyItems.map((item) => (
                <StocktakeRow
                  key={item.id}
                  item={item}
                  saving={saving}
                  value={counts[item.id] ?? ''}
                  onChange={(value) => setCount(item.id, value)}
                />
              ))}
            </div>
          )}
        </Card>
      )}

      <div className="sticky-action-bar">
        <span>
          {conflicts.length ? (
            'Review updated stock'
          ) : changedItems.length ? (
            <>
              <Check size={17} />
              {changedItems.length} ready to reconcile
            </>
          ) : (
            'Counts match tracked stock'
          )}
        </span>
        <Button onClick={saveStocktake} loading={saving}>
          <Save size={17} />
          Save stocktake
        </Button>
      </div>
    </div>
  )
}
