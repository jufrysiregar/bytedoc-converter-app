import * as pdfjsLib from 'pdfjs-dist'
import { configure as configureEncrypt } from 'pdf-lib-encrypt'
import * as pdfLib from 'pdf-lib'

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString()

// Register pdf-lib for pdf-lib-encrypt (AES-256 protect / unlock), safe at module scope.
configureEncrypt(pdfLib)

export { pdfjsLib, pdfLib }
export const { PDFDocument, StandardFonts, rgb, degrees } = pdfLib

/**
 * Load a PDF into a pdf-lib document (tolerant options).
 *
 * Accepts File/Blob, ArrayBuffer or Uint8Array. The ArrayBuffer case matters:
 * `await file.arrayBuffer()` hands over a plain ArrayBuffer, which has NO
 * `.arrayBuffer()` method, calling one threw "fileOrBytes.arrayBuffer is not a
 * function", and every caller that swallows errors showed it as a red
 * "unreadable" card with 0 pages.
 */
export async function loadPdfLib(fileOrBytes, { ignoreEncryption = true } = {}) {
  const bytes =
    fileOrBytes instanceof Uint8Array
      ? fileOrBytes
      : fileOrBytes instanceof ArrayBuffer
        ? new Uint8Array(fileOrBytes)
        : new Uint8Array(await fileOrBytes.arrayBuffer())
  return pdfLib.PDFDocument.load(bytes, { ignoreEncryption, updateMetadata: false })
}

/**
 * Same-origin asset paths vendored by scripts/setup-pdfjs-assets.mjs (public/
 * is served verbatim by Vite dev AND copied into dist, so both work). Without
 * these, pdf.js cannot decode the embedded Identity-H subset fonts that Word /
 * LibreOffice / Python writers embed: getTextContent() then yields blank
 * strings and every digital-text PDF silently fell through to the "scanned
 * image" fallback in the Word / PowerPoint / Excel converters.
 */
const PDFJS_CMAP_URL = '/pdfjs/cmaps/'
const PDFJS_STANDARD_FONT_URL = '/pdfjs/standard_fonts/'

/**
 * Open a PDF with pdf.js and keep BOTH the document and its loading task.
 * pdf.js v6 note: `PDFDocumentProxy` has no `destroy()` (only `cleanup()`);
 * `destroy()` lives on the loading task, so callers that must fully release the
 * worker/transport need the task.
 *
 * Font/CMap defaults live here (single getDocument call site for the whole
 * app); callers can still override anything via `options`.
 */
export async function openPdfJsTask(data, options = {}) {
  const task = pdfjsLib.getDocument({
    data,
    cMapUrl: PDFJS_CMAP_URL,
    cMapPacked: true,
    standardFontDataUrl: PDFJS_STANDARD_FONT_URL,
    useSystemFonts: true,
    disableFontFace: false,
    ...options,
  })
  const doc = await task.promise
  return { doc, task }
}

/**
 * Open a PDF with pdf.js (for rendering / text extraction).
 * A `destroy()` shim is attached because pdf.js v6 removed the method from
 * PDFDocumentProxy, without it every `pdf.destroy()` call site throws
 * "pdf.destroy is not a function" during cleanup.
 */
export async function openPdfJs(data, options = {}) {
  const { doc, task } = await openPdfJsTask(data, options)
  if (typeof doc.destroy !== 'function') doc.destroy = () => task.destroy()
  return doc
}

/**
 * Render one page of a pdf.js document to an <canvas>.
 * Returns { canvas, width, height } in PDF user-unit size * scale.
 */
export async function renderPageToCanvas(pdf, pageNumber, scale = 1, rotation = 0) {
  const page = await pdf.getPage(pageNumber)
  const base = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale, rotation: (base.rotation + rotation) % 360 })
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.floor(viewport.width))
  canvas.height = Math.max(1, Math.floor(viewport.height))
  const ctx = canvas.getContext('2d', { alpha: false })
  ctx.imageSmoothingQuality = 'high'
  await page.render({ canvasContext: ctx, viewport, canvas }).promise
  return { canvas, width: canvas.width, height: canvas.height }
}

/** Data URL thumbnail for display (revoke-free, safe for React state). */
export async function pageThumbnail(pdf, pageNumber, targetWidth = 160, rotation = 0) {
  const page = await pdf.getPage(pageNumber)
  const base = page.getViewport({ scale: 1, rotation: (page.rotate + rotation) % 360 })
  const scale = Math.min(2, targetWidth / base.width)
  const { canvas } = await renderPageToCanvas(pdf, pageNumber, scale, rotation)
  return canvas.toDataURL('image/png')
}

/**
 * Re-serialize a pdf-lib document to a Blob.
 * useObjectStreams=false keeps pdf-lib-encrypt / older tooling happy.
 */
export async function pdfBlob(doc, { useObjectStreams = false } = {}) {
  const bytes = await doc.save({ useObjectStreams })
  return new Blob([bytes], { type: 'application/pdf' })
}

/**
 * Rasterize every page of a PDF into JPEG pages of a new PDF
 * (used by Compress PDF and Redact flatten).
 * opts: { dpi, quality, beforeDraw(ctx, w, h, pageIndex) }
 */
export async function rasterizePdf(bytes, opts = {}) {
  const { dpi = 120, quality = 0.7, beforeDraw = null } = opts
  const pdf = await openPdfJs(bytes instanceof Uint8Array ? bytes : new Uint8Array(await bytes.arrayBuffer()))
  const scale = dpi / 72
  const out = await pdfLib.PDFDocument.create()
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      const { canvas } = await renderPageToCanvas(pdf, i, scale)
      if (beforeDraw) beforeDraw(canvas.getContext('2d'), canvas.width, canvas.height, i - 1)
      const dataUrl = canvas.toDataURL('image/jpeg', quality)
      const img = await out.embedJpg(dataUrl)
      const vp = await (await pdf.getPage(i)).getViewport({ scale: 1 })
      const page = out.addPage([vp.width, vp.height])
      page.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height })
      canvas.width = 0
      canvas.height = 0
    }
  } finally {
    await pdf.destroy()
  }
  return pdfBlob(out)
}

/**
 * True for a usable pdf.js TextItem: has a string, and it is not pure
 * whitespace. Used both for filtering and for the "is this page text or scan"
 * decision, so the two can never disagree.
 */
export function isTextItem(it) {
  return !!it && 'str' in it && typeof it.str === 'string' && it.str.trim().length > 0
}

/**
 * Text items per page from pdf.js: { fontSize, fontName, x, y, str }.
 * A getTextContent() failure is LOGGED, never silently mapped to an empty
 * page (that is what made digital PDFs look "scanned"); the page still gets a
 * chance to fall back to image rendering, but the console says why.
 */
export async function getTextItemsPerPage(pdf) {
  const pages = []
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent({ includeMarkedContent: false })
    const items = content.items
      .filter(isTextItem)
      .map((it) => ({
        str: it.str,
        x: it.transform[4],
        y: it.transform[5],
        width: it.width,
        fontSize: Math.hypot(it.transform[0], it.transform[1]) || it.height,
        fontName: it.fontName,
      }))
    if (import.meta.env?.DEV && !items.length && content.items.length) {
      console.warn(`[bytedoc] page ${i}: ${content.items.length} raw items but none decode to text - check cMapUrl/standardFontDataUrl`)
    }
    pages.push(items)
  }
  return pages
}

/** Plain text of a PDF (page by page). */
export async function pdfToText(fileOrBytes) {
  const bytes =
    fileOrBytes instanceof Uint8Array ? fileOrBytes : new Uint8Array(await fileOrBytes.arrayBuffer())
  const pdf = await openPdfJs(bytes)
  try {
    const pages = await getTextItemsPerPage(pdf)
    return pages.map((items) => items.map((it) => it.str).join(' '))
  } finally {
    await pdf.destroy()
  }
}

/** Next animation frame (for yielding to the UI thread). */
export function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve))
}

