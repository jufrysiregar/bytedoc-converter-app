/**
 * Paint parsed .pptx slides onto a crisp 16:9 PDF page with pdf-lib.
 * Kept separate from the parser so the layout maths can be unit-tested.
 */
import { pdfBlob, PDFDocument, StandardFonts, rgb } from './pdfjs.js'

const PAGE_W = 960
const PAGE_H = 540
const MARGIN = 46
const INK = rgb(0.11, 0.14, 0.19)
const MUTED = rgb(0.35, 0.4, 0.47)
const ACCENT = rgb(0.145, 0.388, 0.922)

/** Wraps a line to roughly `maxChars` characters. */
export function wrapText(text, maxChars) {
  const words = String(text).split(/\s+/).filter(Boolean)
  const lines = []
  let line = ''
  for (const w of words) {
    if ((line + ' ' + w).trim().length > maxChars) {
      if (line) lines.push(line)
      line = w
    } else {
      line = (line ? line + ' ' : '') + w
    }
  }
  if (line) lines.push(line)
  return lines.length ? lines : ['']
}

/** Characters that fit a text width at a given size (approximate but stable). */
export const charsFor = (size, width) => Math.max(12, Math.floor(width / (size * 0.52)))

/** Where the body column starts once the title and any picture are placed. */
export function bodyStart({ hasTitle, hasImage }) {
  return PAGE_H - MARGIN - (hasTitle ? 44 : 0) - (hasImage ? 150 : 0)
}

export async function slidesToPdf(slides) {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)

  for (const slide of slides) {
    const page = doc.addPage([PAGE_W, PAGE_H])
    const images = []
    let y = PAGE_H - MARGIN

    /* background framing: a thin brand bar keeps slides readable as pages */
    page.drawRectangle({ x: 0, y: PAGE_H - 6, width: PAGE_W, height: 6, color: ACCENT })

    for (const block of slide.blocks) {
      if (block.kind === 'title') {
        const lines = wrapText(block.text, charsFor(28, PAGE_W - MARGIN * 2))
        for (const line of lines.slice(0, 2)) {
          page.drawText(line, { x: MARGIN, y, size: 28, font: bold, color: INK })
          y -= 34
        }
        y -= 6
      } else if (block.kind === 'body') {
        for (const para of block.paras) {
          const size = para.level === 0 ? 16 : 14
          const indent = MARGIN + 14 + para.level * 18
          for (const line of wrapText(para.text, charsFor(size, PAGE_W - indent - MARGIN))) {
            if (y < MARGIN + 40) break
            if (line === wrapText(para.text, charsFor(size, PAGE_W - indent - MARGIN))[0]) {
              page.drawCircle({ x: indent - 10, y: y + 4, size: 3, color: MUTED })
            }
            page.drawText(line, { x: indent, y, size, font, color: INK })
            y -= size + 7
          }
          y -= 4
        }
      } else if (block.kind === 'table') {
        const cols = Math.max(...block.rows.map((r) => r.length)) || 1
        const colW = (PAGE_W - MARGIN * 2) / cols
        for (const row of block.rows.slice(0, 12)) {
          if (y < MARGIN + 40) break
          for (let c = 0; c < cols; c += 1) {
            const text = wrapText(row[c] ?? '', Math.floor(colW / 8))[0]
            page.drawText(text, { x: MARGIN + c * colW + 6, y, size: 12, font, color: INK })
          }
          page.drawLine({ start: { x: MARGIN, y: y - 6 }, end: { x: PAGE_W - MARGIN, y: y - 6 }, thickness: 0.6, color: rgb(0.8, 0.83, 0.87) })
          y -= 22
        }
      } else if (block.kind === 'image') {
        try {
          const bytes = await (await fetch(block.data)).arrayBuffer()
          const embedded = block.path?.match(/png$/i) ? await doc.embedPng(bytes) : await doc.embedJpg(bytes)
          const scale = Math.min((PAGE_W - MARGIN * 2) / embedded.width, 210 / embedded.height)
          const w = embedded.width * scale
          const h = embedded.height * scale
          if (y - h < MARGIN + 40) break
          page.drawImage(embedded, { x: MARGIN, y: y - h, width: w, height: h })
          images.push(w)
          y -= h + 18
        } catch {
          /* an unreadable media part must not kill the whole deck */
        }
      }
    }

    page.drawText(`Slide ${slide.number}`, { x: PAGE_W - MARGIN - 70, y: 22, size: 11, font, color: MUTED })
  }

  return pdfBlob(doc)
}
