/**
 * Minimal line-level diff (LCS backtrace), no dependency.
 * Input: two arrays of lines. Output: array of rows
 * { left: {text, type} | null, right: {text, type} | null }
 * type: 'same' | 'del' | 'ins' | 'mod'
 */
export function diffLines(a, b) {
  const n = a.length
  const m = b.length
  // Cap for O(n*m) DP table safety
  if (n * m > 4_000_000) {
    return naiveRows(a, b)
  }
  const dp = new Uint32Array((n + 1) * (m + 1))
  const at = (i, j) => i * (m + 1) + j
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[at(i, j)] =
        a[i] === b[j] ? dp[at(i + 1, j + 1)] + 1 : Math.max(dp[at(i + 1, j)], dp[at(i, j + 1)])
    }
  }
  const rows = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      rows.push({ left: { text: a[i], type: 'same' }, right: { text: b[j], type: 'same' } })
      i++
      j++
    } else if (dp[at(i + 1, j)] >= dp[at(i, j + 1)]) {
      rows.push({ left: { text: a[i], type: 'del' }, right: null })
      i++
    } else {
      rows.push({ left: null, right: { text: b[j], type: 'ins' } })
      j++
    }
  }
  while (i < n) rows.push({ left: { text: a[i++], type: 'del' }, right: null })
  while (j < m) rows.push({ left: null, right: { text: b[j++], type: 'ins' } })
  // Pair adjacent del+ins as "modified"
  for (let k = 0; k < rows.length - 1; k++) {
    const r = rows[k]
    const s = rows[k + 1]
    if (r.left?.type === 'del' && !r.right && s.right?.type === 'ins' && !s.left) {
      rows[k] = { left: { text: r.left.text, type: 'mod' }, right: { text: s.right.text, type: 'mod' } }
      rows.splice(k + 1, 1)
    }
  }
  return rows
}

function naiveRows(a, b) {
  const rows = []
  const max = Math.max(a.length, b.length)
  for (let i = 0; i < max; i++) {
    const l = a[i]
    const r = b[i]
    if (l === r) rows.push({ left: { text: l, type: 'same' }, right: { text: r, type: 'same' } })
    else
      rows.push({
        left: l !== undefined ? { text: l, type: 'del' } : null,
        right: r !== undefined ? { text: r, type: 'ins' } : null,
      })
  }
  return rows
}
