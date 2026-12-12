/**
 * Pure page-range maths for Split PDF (no DOM, no React) so the parsing,
 * formatting and grouping the UI relies on can be unit-tested head-lessly.
 * Page numbers here are 1-based (what the user types); groups are arrays of
 * 0-based indices (what pdf-lib wants).
 */

/** "1-3, 5, 8-10" against a page count -> [[0,1,2],[4],[7,8,9]] */
export function parseRanges(input, pageCount) {
  const parts = String(input || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (!parts.length) throw new Error('empty')
  const out = []
  for (const part of parts) {
    const m = /^(\d+)\s*(?:[-–]\s*(\d+))?$/.exec(part)
    if (!m) throw new Error(`bad part: ${part}`)
    const a = parseInt(m[1], 10)
    const b = m[2] ? parseInt(m[2], 10) : a
    if (a < 1 || b > pageCount || a > b) throw new Error(`out of range: ${part}`)
    const list = []
    for (let p = a; p <= b; p++) list.push(p - 1)
    out.push(list)
  }
  return out
}

/** [[0,1,2],[4]] -> "1-3,5" (1-based, minimal notation) */
export function formatRanges(groups) {
  return (groups || [])
    .map((g) => {
      if (!g.length) return ''
      const a = g[0] + 1
      const b = g[g.length - 1] + 1
      return a === b ? `${a}` : `${a}-${b}`
    })
    .filter(Boolean)
    .join(',')
}

/** [{from,to}] 1-based -> [[0..]] 0-based, clamped to pageCount. */
export function rangesToGroups(ranges, pageCount) {
  const groups = []
  for (const r of ranges || []) {
    const from = Math.max(1, Math.min(pageCount, Number(r.from) || 1))
    const to = Math.max(from, Math.min(pageCount, Number(r.to) || from))
    const list = []
    for (let p = from; p <= to; p++) list.push(p - 1)
    groups.push(list)
  }
  return groups
}

/** How many ranges a list covers, ignoring empties. */
export function countRanges(ranges) {
  return (ranges || []).filter((r) => Number(r.from) >= 1 && Number(r.to) >= Number(r.from)).length
}

/** Fixed-size chunks over 1..pageCount -> [[0..n-1],[n..]] */
export function chunkGroups(pageCount, size) {
  const step = Math.max(1, Math.floor(Number(size) || 1))
  const groups = []
  for (let start = 0; start < pageCount; start += step) {
    const list = []
    for (let p = start; p < Math.min(pageCount, start + step); p++) list.push(p)
    groups.push(list)
  }
  return groups
}

/** Merge groups into one flat, de-duplicated, ascending index list. */
export function mergeGroups(groups) {
  const seen = new Set()
  for (const g of groups || []) for (const p of g) seen.add(p)
  return [...seen].sort((a, b) => a - b)
}

/**
 * Which output file each page belongs to, for the stage preview.
 * Returns an array of length pageCount holding the 1-based part number
 * (or 0 when the page is not covered).
 */
export function partMap(groups, pageCount) {
  const map = new Array(pageCount).fill(0)
  ;(groups || []).forEach((g, i) => {
    for (const p of g) if (p >= 0 && p < pageCount) map[p] = i + 1
  })
  return map
}
