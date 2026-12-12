/**
 * PDF page -> editable PowerPoint text blocks.
 *
 * A PDF hands us flat fragments ("string at x,y, size s"). This module turns
 * those into positioned, mergeable text blocks in slide inches so pptxgenjs can
 * emit real `addText` boxes (clickable, editable, restylable) instead of one
 * flat screenshot per page. Pure functions, so the audits can prove the mapping
 * with synthetic item lists.
 */

import { SLIDE_H, SLIDE_W } from './pptxLayout.js'

/** Items within this many PDF points of each other share a baseline. */
export const LINE_TOLERANCE = 4

/** Horizontal gap (points) that starts a new cell/column inside a line. */
export const COLUMN_GAP = 14

/** Consecutive lines closer than this ratio of their size merge into a block. */
const BLOCK_GAP_RATIO = 1.7

/** Relative size above the body median that marks a heading line. */
const HEADING_RATIO = 1.35

/** Rough advance width per character; PDFs rarely expose real metrics. */
const CHAR_FACTOR = 0.55

/**
 * Map PDF points (origin bottom-left) to slide inches (origin top-left).
 */
export function pageToSlideTransform(pageW, pageH, slideW = SLIDE_W, slideH = SLIDE_H) {
  if (!pageW || !pageH) return { scale: 1, dx: 0, dy: 0 }
  const scale = Math.min(slideW / pageW, slideH / pageH)
  return { scale, dx: (slideW - pageW * scale) / 2, dy: (slideH - pageH * scale) / 2 }
}

/** One text fragment -> line membership helper. */
function estimateWidth(item) {
  return Math.max(item.fontSize, 6) * CHAR_FACTOR * String(item.str).length
}

/**
 * Group items into visual lines: same Y band (within tolerance), ordered by X,
 * with wide horizontal gaps preserved as spacing so columns stay readable.
 */
export function linesFromItems(items, tolerance = LINE_TOLERANCE, gap = COLUMN_GAP) {
  const usable = items
    .filter((it) => String(it.str ?? '').trim().length > 0)
    .map((it) => ({ ...it, width: estimateWidth(it) }))
  const sorted = [...usable].sort((a, b) => b.y - a.y || a.x - b.x)
  const lines = []
  for (const it of sorted) {
    const last = lines[lines.length - 1]
    if (last && Math.abs(last.y - it.y) <= tolerance) {
      last.items.push(it)
      last.size = Math.max(last.size, it.fontSize)
    } else {
      lines.push({ y: it.y, size: it.fontSize, items: [it] })
    }
  }
  return lines
    .map((line) => {
      const parts = line.items.sort((a, b) => a.x - b.x)
      let text = ''
      let cursor = null
      for (const p of parts) {
        if (cursor != null && p.x - cursor > gap) text += '   '
        else if (cursor != null) text += ' '
        text += p.str.trim()
        cursor = p.x + p.width
      }
      const x = parts[0].x
      const right = Math.max(...parts.map((p) => p.x + p.width))
      return { y: line.y, x, width: right - x, size: line.size, text: text.replace(/\s+/g, ' ').trim() }
    })
    .filter((l) => l.text)
}

/**
 * Lines -> blocks. Adjacent lines that start at the same left edge, share a
 * similar size and sit close vertically merge into one editable text box so
 * paragraphs stay a single object in PowerPoint.
 */
export function blocksFromLines(lines, bodySize) {
  const blocks = []
  for (const line of lines) {
    const last = blocks[blocks.length - 1]
    const heading = line.size >= bodySize * HEADING_RATIO
    const lastHeading = last && last.bold
    const joinable =
      last &&
      !heading &&
      !lastHeading &&
      Math.abs(line.x - last.x) <= 6 &&
      Math.abs(line.size - last.size) <= 1.5 &&
      last.bottom - line.y <= Math.max(line.size, last.size) * BLOCK_GAP_RATIO
    if (joinable) {
      last.lines.push(line.text)
      last.bottom = line.y
      last.size = Math.max(last.size, line.size)
    } else {
      blocks.push({
        x: line.x,
        top: line.y + line.size,
        bottom: line.y,
        width: line.width,
        size: line.size,
        bold: heading,
        lines: [line.text],
      })
    }
  }
  return blocks
}

/** Clamp a box inside the slide so nothing can overflow off-canvas. */
function clampBox(x, y, w, h, slideW = SLIDE_W, slideH = SLIDE_H) {
  const MARGIN = 0.05
  const left = Math.min(Math.max(x, MARGIN), slideW - MARGIN - 0.5)
  const top = Math.min(Math.max(y, MARGIN), slideH - MARGIN - 0.2)
  return {
    x: left,
    y: top,
    w: Math.min(w, slideW - MARGIN - left),
    h: Math.min(h, slideH - MARGIN - top),
  }
}

/**
 * Page model: [{ x, y, w, h, text, fontSize, bold }] in slide inches,
 * ready for slide.addText(text, { x, y, w, h, fontSize, ... }).
 */
export function slideBlocksForPage(items, pageW, pageH, slideW = SLIDE_W, slideH = SLIDE_H) {
  const lines = linesFromItems(items)
  if (!lines.length) return []
  const sizes = lines.map((l) => l.size).sort((a, b) => a - b)
  const bodySize = sizes[Math.floor(sizes.length / 2)] || 12
  const { scale, dx, dy } = pageToSlideTransform(pageW, pageH, slideW, slideH)
  return blocksFromLines(lines, bodySize).map((b) => {
    const box = clampBox(
      dx + b.x * scale,
      dy + (pageH - b.top) * scale,
      Math.max(b.width * scale, 0.6),
      Math.max((b.top - b.bottom + b.size * 0.3) * scale, 0.22),
      slideW,
      slideH,
    )
    return {
      ...box,
      text: b.lines.join('\n'),
      fontSize: Math.min(Math.max(Math.round(b.size * scale * 72), 8), 40),
      bold: b.bold,
    }
  })
}
