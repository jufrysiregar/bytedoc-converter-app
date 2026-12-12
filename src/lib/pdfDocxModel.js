/**
 * Reconstruct document structure from flat PDF text items.
 *
 * A PDF only knows "string X drawn at (x, y) with size s". Turning that back into
 * headings, paragraphs and page breaks is a geometry problem, so it lives here as
 * pure functions the audits can test with synthetic item lists.
 */

/** Items that sit within this many points of each other belong to one line. */
export const LINE_TOLERANCE = 4

/** Relative font size above the body median that counts as a heading. */
export const HEADING_RATIO = 1.35

export function medianFontSize(pages) {
  const sizes = pages.flat().map((i) => i.fontSize).filter((s) => s > 0).sort((a, b) => a - b)
  if (!sizes.length) return 12
  return sizes[Math.floor(sizes.length / 2)]
}

/** One line of text: items sharing a Y band, ordered left to right. */
export function linesFromItems(items, tolerance = LINE_TOLERANCE) {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x)
  const lines = []
  for (const it of sorted) {
    const last = lines[lines.length - 1]
    if (last && Math.abs(last.y - it.y) <= tolerance) {
      last.parts.push(it)
      last.size = Math.max(last.size, it.fontSize)
    } else {
      lines.push({ y: it.y, size: it.fontSize, parts: [it] })
    }
  }
  return lines.map((l) => ({
    y: l.y,
    size: l.size,
    x: Math.min(...l.parts.map((part) => part.x)),
    right: Math.max(...l.parts.map((part) => part.x + (part.width || part.fontSize * 0.55 * String(part.str).length))),
    text: l.parts
      .sort((a, b) => a.x - b.x)
      .map((p) => p.str)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim(),
  }))
}

/**
 * Lines -> blocks. Keep visual gaps between paragraphs instead of merging every
 * normal line on a scanned page into one giant paragraph.
 */
export function blocksForPage(lines, bodySize) {
  const out = []
  let para = []
  let previousLine = null
  const flush = () => {
    if (para.length) {
      out.push({ type: 'text', text: para.map((line) => line.text).join(' ').replace(/\s+/g, ' ').trim() })
      para = []
    }
    previousLine = null
  }
  for (const line of lines) {
    if (!line.text) continue
    if (line.size >= bodySize * HEADING_RATIO) {
      flush()
      out.push({ type: 'heading', level: line.size >= bodySize * 1.8 ? 1 : 2, text: line.text })
    } else if (line.text.length <= 2 && !/[.!?]$/.test(line.text)) {
      /* stray bullets and page furniture stay on their own line */
      flush()
      out.push({ type: 'text', text: line.text })
    } else {
      const verticalGap = previousLine ? previousLine.y - line.y : 0
      const leftIndentChange = previousLine ? Math.abs(previousLine.x - line.x) : 0
      if (para.length && (verticalGap > Math.max(10, bodySize * 1.8) || leftIndentChange > Math.max(24, bodySize * 2.5))) {
        flush()
      }
      para.push(line)
      previousLine = line
    }
  }
  flush()
  return out
}

/** Full document model: [{ page, blocks: [...] }] with page breaks between pages. */
export function docModelFromPages(pages) {
  const bodySize = medianFontSize(pages)
  return pages.map((items, index) => ({
    page: index + 1,
    isLast: index === pages.length - 1,
    blocks: blocksForPage(linesFromItems(items), bodySize),
  }))
}

/**
 * True when a page carries no selectable text at all (a scan, or a page that is
 * only an embedded graphic). Those pages get rendered to an image instead of
 * silently exporting as blank space.
 */
export function pageHasText(items = []) {
  return items.some((it) => !!it && typeof it.str === 'string' && it.str.trim().length > 0)
}
