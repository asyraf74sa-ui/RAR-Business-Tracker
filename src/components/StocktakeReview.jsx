import { useEffect, useMemo, useState } from 'react'
import { AlertCircle } from 'lucide-react'
import { currentCounts, editCount } from '../lib/stocktakeDraft.js'
import { formatQuantity } from '../lib/format.js'
import { Button, Card } from './ui.jsx'

export function useStocktake(items, column) {
  const [draft, update] = useState({})
  const { counts, conflicts, resolved } = useMemo(
    () => currentCounts(items, column, draft),
    [items, column, draft]
  )
  useEffect(() => {
    if (!resolved.length) return
    // A completed count or an archived row must not be applied on a later refresh.
    update((current) => {
      const next = { ...current }
      for (const id of resolved) if (current[id] === draft[id]) delete next[id]
      return next
    })
  }, [resolved, draft])

  const setCount = (id, text) => {
    const row = items.find((item) => item.id === id)
    if (row) update((current) => editCount(current, row, column, text))
  }
  return { counts, conflicts, setCount, resetCounts: () => update({}), edited: Object.keys(draft).length > 0 }
}

export function StocktakeReview({ conflicts, setCount }) {
  if (!conflicts.length) return null
  return (
    <Card className="stock-review">
      <div role="alert">
        <h2>
          <AlertCircle size={20} /> Stock changed during your count
        </h2>
        <p>Check these items again before saving. Other counts are still here.</p>
      </div>
      {conflicts.map(({ id, name, latest, baseline, text }) => (
        <div className="stock-review-row" key={id}>
          <div>
            <strong>{name}</strong>
            <p>
              Tracked {formatQuantity(baseline)} → {formatQuantity(latest)} · Your count {text || 'blank'}
            </p>
          </div>
          <div>
            <Button size="small" variant="secondary" onClick={() => setCount(id, String(latest))}>
              Use latest stock
            </Button>
            {text !== '' && (
              <Button size="small" onClick={() => setCount(id, text)}>
                I rechecked {text}
              </Button>
            )}
          </div>
        </div>
      ))}
    </Card>
  )
}
