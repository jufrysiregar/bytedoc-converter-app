/**
 * PDF text items -> spreadsheet grid.
 *
 * A PDF only stores "string drawn at (x, y)". Rebuilding a table from that is a
 * geometry problem: cluster items into rows by their Y baseline, then split each
 * row into cells wherever a real horizontal gap appears. Everything here is pure
 * so the audits can prove it with synthetic item lists.
 */

/** Items within this many PDF points of each other share a row. */
export const ROW_TOLERANCE = 5

/** Minimum horizontal gap (points) that starts a new cell. */
export const MIN_COLUMN_GAP = 14

/** ...or 1.5x the average character advance width, whichever is larger. */
export const COLUMN_GAP_FACTOR = 1.5

/** Rough advance width per character; PDFs rarely expose real metrics. */
const CHAR_FACTOR = 0.55

function charWidth(item) {
  const textLength = String(item.str ?? '').trim().length
  if (item.width > 0 && textLength) return item.width / textLength
  const size = item.fontSize || 12
  return Math.max(size * CHAR_FACTOR, 3)
}

/** Average per-character width across the page, used as the gap baseline. */
export function avgCharWidth(items) {
  const usable = items.filter((it) => String(it.str ?? '').trim().length > 0)
  if (!usable.length) return 6
  const totalChars = usable.reduce((n, it) => n + Math.max(String(it.str).length, 1), 0)
  return Math.max(usable.reduce((n, it) => n + charWidth(it), 0) / totalChars, 3)
}

/**
 * Rows of items, top to bottom (PDF Y grows upward, so descending), each row
 * sorted left to right. Whitespace-only fragments never make it in.
 */
export function rowsFromItems(items, tolerance = ROW_TOLERANCE) {
  const usable = items
    .filter((it) => String(it.str ?? '').trim().length > 0)
    .sort((a, b) => b.y - a.y || a.x - b.x)
  const rows = []
  for (const it of usable) {
    const last = rows[rows.length - 1]
    if (last && Math.abs(last.y - it.y) <= tolerance) last.cells.push(it)
    else rows.push({ y: it.y, cells: [it] })
  }
  return rows.map((r) => ({ y: r.y, cells: r.cells.sort((a, b) => a.x - b.x) }))
}

/**
 * One visual row -> cells. Fragments closer together than the gap threshold are
 * joined with a single space (they belong to the same sentence); a real gap
 * starts a new column. This is what used to collapse whole tables into one
 * cell or scatter prose into dozens of empty ones.
 */
export function cellsFromRow(cells, gap) {
  const out = []
  let text = ''
  let cursor = null
  for (const c of [...cells].sort((a, b) => a.x - b.x)) {
    const str = String(c.str).trim()
    if (!str) continue
    if (cursor != null && c.x - cursor > gap) {
      out.push(text)
      text = str
    } else {
      text = text ? `${text} ${str}` : str
    }
    cursor = c.x + charWidth(c) * str.length
  }
  if (text) out.push(text)
  return out
}

function segmentsFromRow(items, gap) {
  const segments = []
  let parts = []
  let right = null
  const flush = () => {
    if (!parts.length) return
    const text = parts.map((part) => String(part.str).trim()).filter(Boolean).join(' ')
    segments.push({
      text,
      x: Math.min(...parts.map((part) => part.x)),
      right: Math.max(...parts.map((part) => part.x + charWidth(part) * String(part.str).trim().length)),
      fontSize: Math.max(...parts.map((part) => part.fontSize || 12)),
    })
    parts = []
    right = null
  }
  for (const item of [...items].sort((a, b) => a.x - b.x)) {
    if (right != null && item.x - right > gap) flush()
    parts.push(item)
    right = item.x + charWidth(item) * String(item.str).trim().length
  }
  flush()
  return segments
}

function joinParagraphRows(rows) {
  const out = []
  for (const row of rows) {
    const segment = row.segments.length === 1 ? row.segments[0] : null
    const previous = out[out.length - 1]
    const previousSegment = previous?.segments.length === 1 ? previous.segments[0] : null
    const verticalGap = previous ? previous.y - row.y : Infinity
    const canJoin = segment && previousSegment &&
      segment.text.length >= 20 && previousSegment.text.length >= 20 &&
      Math.abs(segment.x - previousSegment.x) <= 10 &&
      Math.abs(segment.fontSize - previousSegment.fontSize) <= 2 &&
      verticalGap <= Math.max(segment.fontSize, previousSegment.fontSize) * 2.5
    if (canJoin) {
      previousSegment.text += `\n${segment.text}`
      previousSegment.right = Math.max(previousSegment.right, segment.right)
      previous.y = row.y
    } else {
      out.push({ ...row, segments: row.segments.map((cell) => ({ ...cell })) })
    }
  }
  return out
}

function columnAnchors(rows, tolerance) {
  const anchors = []
  for (const segment of rows.flatMap((row) => row.segments).sort((a, b) => a.x - b.x)) {
    const nearest = anchors.reduce((best, anchor) => {
      const distance = Math.abs(anchor.x - segment.x)
      return distance < best.distance ? { anchor, distance } : best
    }, { anchor: null, distance: Infinity })
    if (nearest.anchor && nearest.distance <= tolerance) {
      nearest.anchor.x = (nearest.anchor.x * nearest.anchor.count + segment.x) / (nearest.anchor.count + 1)
      nearest.anchor.count += 1
    } else if (anchors.length < 24) {
      anchors.push({ x: segment.x, count: 1 })
    }
  }
  return anchors.sort((a, b) => a.x - b.x)
}

function nearestColumn(x, anchors) {
  let index = 0
  for (let i = 1; i < anchors.length; i += 1) {
    if (Math.abs(anchors[i].x - x) < Math.abs(anchors[index].x - x)) index = i
  }
  return index
}

/** Build a page-sized grid with stable columns and merged cells for long text. */
export function sheetModelForItems(items, pageWidth = 612) {
  const rows = rowsFromItems(items)
  if (!rows.length) return { aoa: [], merges: [], widths: [], heights: [] }
  const gap = Math.max(MIN_COLUMN_GAP, avgCharWidth(items) * COLUMN_GAP_FACTOR)
  const positionedRows = joinParagraphRows(rows.map((row) => ({
    y: row.y,
    segments: segmentsFromRow(row.cells, gap),
  })))
  const anchors = columnAnchors(positionedRows, Math.max(18, avgCharWidth(items) * 3))
  const colCount = Math.max(1, anchors.length)
  const aoa = positionedRows.map(() => Array(colCount).fill(''))
  const merges = []

  positionedRows.forEach((row, rowIndex) => {
    const cells = row.segments.map((segment) => ({ ...segment, col: nearestColumn(segment.x, anchors) }))
      .sort((a, b) => a.x - b.x)
    cells.forEach((cell, index) => {
      const next = cells[index + 1]
      let startCol = cell.col
      if (index > 0 && startCol <= cells[index - 1].col) startCol = Math.min(colCount - 1, cells[index - 1].col + 1)
      const endCol = Math.max(startCol, next ? Math.min(colCount - 1, next.col - 1) : colCount - 1)
      const value = /^[-+]?\d+(?:[.,]\d+)?$/.test(cell.text.trim())
        ? Number(cell.text.trim().replace(',', '.'))
        : cell.text
      aoa[rowIndex][startCol] = value
      if (endCol > startCol) merges.push({ s: { r: rowIndex, c: startCol }, e: { r: rowIndex, c: endCol } })
    })
  })

  const widths = anchors.map((anchor, index) => {
    const nextX = anchors[index + 1]?.x ?? pageWidth
    const fraction = Math.max(0.025, (nextX - anchor.x) / pageWidth)
    return { wch: Math.max(5, Math.min(34, Math.round(fraction * 110))) }
  })
  const heights = positionedRows.map((row) => {
    const lines = Math.max(1, ...row.segments.map((segment) => segment.text.split('\n').length))
    const fontSize = Math.max(9, ...row.segments.map((segment) => segment.fontSize || 12))
    return { hpt: Math.min(300, Math.max(18, lines * fontSize * 1.35)) }
  })
  return { aoa, merges, widths, heights }
}

/**
 * Array-of-arrays for XLSX.utils.aoa_to_sheet. Returns [] for pages with no
 * extractable text so the caller can write a status note instead of an empty
 * table block.
 */
export function sheetAoaForItems(items) {
  return sheetModelForItems(items).aoa.filter((row) => row.some((cell) => String(cell).trim().length > 0))
}

/** Section banner inside each sheet, bilingual. */
export function sheetBannerFor(page, lang = 'id') {
  return lang === 'id' ? `Halaman ${page}` : `Page ${page}`
}

/** Scanned/graphic page: a single honest note row instead of a blank block. */
export function scanNoteFor(page, lang = 'id') {
  return lang === 'id'
    ? `Halaman ${page}: Halaman berupa gambar/scan tanpa teks yang dapat diekstrak`
    : `Page ${page}: image or scanned page with no extractable text`
}

/** Worksheet name per page, inside Excel's 31-character limit. */
export function sheetNameFor(page, _lang = 'id') {
  return `Table ${page}`.slice(0, 31)
}

/**
 * Column widths for the sheet's `!cols`, sized from the actual populated cell
 * strings so nothing renders clipped, bounded so one giant paragraph column
 * cannot stretch the sheet into something unusable.
 */
export function columnWidths(aoa, { min = 9, max = 60 } = {}) {
  const widths = []
  for (const row of aoa) {
    row.forEach((cell, i) => {
      const len = String(cell ?? '').length
      widths[i] = Math.max(widths[i] ?? min, Math.min(max, len + 2))
    })
  }
  return widths.map((wch) => ({ wch }))
}
