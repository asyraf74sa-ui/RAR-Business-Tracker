/** Only typed values belong to a draft. All other counts follow the newest signed-in snapshot. */
export function editCount(draft, item, column, text) {
  const next = { ...draft }
  const baseline = Number(item[column])
  if (text.trim() && Number(text) === baseline) delete next[item.id]
  else next[item.id] = { baseline, text }
  return next
}

export function currentCounts(items, column, draft) {
  const counts = {}
  const conflicts = []
  const resolved = []
  for (const row of items) {
    const value = Number(row[column])
    const edit = draft[row.id]
    counts[row.id] = edit ? edit.text : String(value)
    if (!edit) continue
    if (edit.text.trim() && Number(edit.text) === value) {
      resolved.push(row.id)
    } else if (value !== edit.baseline) {
      conflicts.push({ id: row.id, name: row.name, latest: value, ...edit })
    }
  }
  const known = new Set(items.map((row) => row.id))
  for (const key of Object.keys(draft)) if (!known.has(key)) resolved.push(key)
  return { counts, conflicts, resolved }
}
