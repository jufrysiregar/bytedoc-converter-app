import { getTextItemsPerPage, openPdfJs, renderPageToCanvas } from './pdfjs.js'
import { ocrImageData } from './ocr.js'

const OCR_SCALE = 2.4

/**
 * Return native PDF text where available and OCR text lines for image-only pages.
 * OCR line coordinates are converted from the rendered canvas back to PDF points,
 * so the existing Word, PowerPoint and Excel layout models can reuse them.
 */
export async function readPdfPageItems(pdf, pageNumber, onProgress, { granularity = 'words' } = {}) {
  const page = await pdf.getPage(pageNumber)
  const [items] = await getTextItemsPerPage({ numPages: 1, getPage: async () => page })
  if (items.length) return items

  const viewport = page.getViewport({ scale: 1 })
  const { canvas } = await renderPageToCanvas(pdf, pageNumber, OCR_SCALE)
  try {
    const data = await ocrImageData(canvas, { langs: 'eng+ind', onProgress })
    const scaleX = canvas.width / viewport.width
    const scaleY = canvas.height / viewport.height
    const lines = (data.blocks || []).flatMap((block) =>
      (block.paragraphs || []).flatMap((paragraph) => paragraph.lines || []),
    )
    const rawWords = lines.flatMap((line) => line.words || [])
    const recognized = granularity === 'lines'
      ? lines.map((line) => {
        const words = (line.words || []).filter((word) => word.text?.trim() && word.confidence >= 20)
        const text = (words.length ? words.map((word) => word.text.trim()).join(' ') : line.text?.trim())
          ?.replace(/\uFFFD/g, '')
          .replace(/\s+/g, ' ')
          .trim()
        const confidence = words.length
          ? words.reduce((sum, word) => sum + word.confidence, 0) / words.length
          : line.confidence
        return { ...line, text, confidence }
      }).filter((line) => {
        const letterCount = (line.text?.match(/[A-Za-zÀ-ÿ]/g) || []).length
        const tokens = line.text?.match(/[\p{L}\p{N}]+/gu) || []
        const isolatedTokenRatio = tokens.length
          ? tokens.filter((token) => token.length <= 2).length / tokens.length
          : 1
        return line.text?.trim() && line.confidence >= 30 && letterCount >= 3 && isolatedTokenRatio <= 0.45
      })
      : rawWords.filter((word) => word.text?.trim() && word.confidence >= 15)
    if (import.meta.env?.DEV && !recognized.length) {
      console.warn(`[bytedoc] OCR page ${pageNumber}: ${rawWords.length} words, ${data.text?.trim().length || 0} text characters, max confidence ${Math.max(0, ...rawWords.map((word) => word.confidence || 0))}`)
    }
    const units = recognized.length ? recognized : (granularity === 'lines' ? [] : lines.filter((line) => line.text?.trim() && line.confidence >= 15))
    return units.map((unit) => ({
        str: unit.text.trim().replace(/\uFFFD/g, '').replace(/\s+/g, ' '),
        x: unit.bbox.x0 / scaleX,
        y: viewport.height - unit.bbox.y1 / scaleY,
        width: (unit.bbox.x1 - unit.bbox.x0) / scaleX,
        fontSize: Math.max(6, (unit.bbox.y1 - unit.bbox.y0) / scaleY),
        confidence: unit.confidence,
        source: 'ocr',
      }))
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}

/** Read a fresh copy of the file and OCR only pages with no selectable text. */
export async function readPdfTextPages(file, onProgress) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const pdf = await openPdfJs(bytes)
  try {
    const pages = []
    for (let page = 1; page <= pdf.numPages; page += 1) {
      onProgress?.({ page, total: pdf.numPages, stage: 'reading' })
      pages.push(await readPdfPageItems(pdf, page, (stage, progress) => {
        onProgress?.({ page, total: pdf.numPages, stage, progress })
      }))
    }
    return pages
  } finally {
    await pdf.destroy()
  }
}
