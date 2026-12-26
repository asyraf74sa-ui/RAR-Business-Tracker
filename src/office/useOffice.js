import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { analyse } from './briefing.js'
import { validBrief, validEntries } from './entries.js'

const PERIOD = 15_000
function loadQueue(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '{}')
    return validEntries(parsed)
  } catch {
    return {}
  }
}
function persist(key, queue) {
  try {
    if (Object.keys(queue).length) localStorage.setItem(key, JSON.stringify(queue))
    else localStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}

export function useOffice(user, initialData) {
  const key = `mr-rar-pending-v1-${user.id}`
  const [state] = useState(() => ({
    stamp: '',
    read: null,
    write: null,
    carry: null,
    timer: null,
    queue: loadQueue(key),
    active: true,
    offset: 0,
  }))
  const [entries, setEntries] = useState(state.queue)
  const [reading, setReading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [pending, setPending] = useState(Boolean(Object.keys(state.queue).length))
  const [volatile, setVolatile] = useState(false)
  const [disconnected, setDisconnected] = useState(false)
  const [sample, setSample] = useState({ data: initialData, at: 0 })
  const [now, setNow] = useState(Date.now)
  const [check, setCheck] = useState(0)
  const refresh = useCallback(async () => {
    if (state.read) return state.read
    setReading(true)
    // Include locally queued edits even if the write completes before this
    // request returns. A retry should never hide unrelated saved entries.
    const carry = { ...state.queue }
    state.carry = carry
    const req = async () => {
      try {
        const { data: result, error } = await supabase
          .rpc('office_read_brief', { p_stamp: state.stamp })
          .abortSignal(AbortSignal.timeout(12000))
        if (!state.active) return false
        if (
          error ||
          !result?.stamp ||
          !Number.isFinite(Date.parse(result.checkedAt)) ||
          (result.data ? !validBrief(result.data) : result.stamp !== state.stamp)
        )
          throw new Error('Data yang diterima tak lengkap.')
        const at = Date.parse(result.checkedAt)
        state.offset = at - Date.now()
        if (result.data) {
          const { entries: incoming, ...data } = result.data
          setSample({ data, at })
          state.stamp = Object.keys(carry).length ? '' : result.stamp
          setEntries({ ...validEntries(incoming), ...carry })
        } else setSample((prev) => ({ ...prev, at }))
        setNow(at)
        setCheck(Date.now())
        setDisconnected(false)
        return true
      } catch {
        if (state.active) setDisconnected(true)
        return false
      } finally {
        state.carry = null
        state.read = null
        if (state.active) setReading(false)
      }
    }
    state.read = req()
    return state.read
  }, [state])

  const flush = useCallback(() => {
    clearTimeout(state.timer)
    if (state.write || !Object.keys(state.queue).length) return state.write
    state.write = (async () => {
      setSaving(true)
      try {
        while (Object.keys(state.queue).length) {
          const batch = Object.entries(state.queue).slice(0, 30)
          const rows = batch.map(([slot, value]) => ({ user_id: user.id, slot, value }))
          const { error } = await supabase
            .from('mr_rar_office_entries')
            .upsert(rows, { onConflict: 'user_id,slot' })
            .abortSignal(AbortSignal.timeout(12000))
          if (error) throw error
          for (const [slot, v] of batch) if (state.queue[slot] === v) delete state.queue[slot]
          const ok = persist(key, state.queue)
          if (state.active) setVolatile(!ok && Object.keys(state.queue).length > 0)
        }
        if (state.active) setPending(false)
      } catch {
        if (state.active) setPending(true)
      } finally {
        state.write = null
        if (state.active) setSaving(false)
      }
    })()
    return state.write
  }, [state, key, user.id])
  const save = useCallback(
    (slot, value) => {
      if (state.carry) state.carry[slot] = value
      state.queue[slot] = value
      setEntries((prev) => ({ ...prev, [slot]: value }))
      setPending(true)
      setVolatile(!persist(key, state.queue))
      // Save each page change to the device straight away. While dragging
      // through a book, send just the most recent page to the server.
      if (slot.startsWith('reading:')) {
        clearTimeout(state.timer)
        state.timer = setTimeout(flush, 260)
      } else void flush()
    },
    [flush, key, state]
  )

  useEffect(() => {
    state.active = true
    const sync = () => {
      if (!state.active) return
      if (document.hidden) {
        void flush()
        return
      }
      setNow(Date.now() + state.offset)
      void refresh()
      void flush()
    }
    const tick = setInterval(() => {
      if (!document.hidden) setNow(Date.now() + state.offset)
    }, 1000)
    const interval = setInterval(sync, PERIOD)
    const offline = () => setDisconnected(true)
    const events = [
      [document, 'visibilitychange', sync],
      [window, 'focus', sync],
      [window, 'online', sync],
      [window, 'offline', offline],
    ]
    for (const [el, type, fn] of events) el.addEventListener(type, fn)
    sync()
    return () => {
      void flush()
      state.active = false
      clearInterval(interval)
      clearInterval(tick)
      for (const [el, type, fn] of events) el.removeEventListener(type, fn)
    }
  }, [state, refresh, flush])
  const brief = useMemo(() => analyse(sample.data, sample.at || Date.now()), [sample])
  const fresh = !!check && !disconnected && Date.now() - check < 45_000
  return {
    brief,
    data: sample.data,
    entries,
    save,
    flush,
    reading,
    saving,
    pending,
    volatile,
    refresh,
    now,
    fresh,
    disconnected,
    at: sample.at,
  }
}
