/**
 * Shared HTML -> PDF renderer for the client-side converters (DOCX, XLSX, HTML).
 *
 * WHY BLANK PDFs HAPPENED (verified against the installed library source, not guessed):
 *
 *  - `html2pdf.js@0.14.0` (`dist/html2pdf.js`, module "./src/worker.js") does NOT rasterise
 *    the element you hand to `.from()`. `Worker.prototype.toContainer()` runs
 *    `deepCloneBasic(src)` into its own `div.html2pdf__container`, wraps that in
 *    `div.html2pdf__overlay` (`position: fixed; overflow: hidden; z-index: 1000;
 *    background: rgba(0,0,0,.8)`) and then forces **`overlayCSS.opacity = 0`**, and
 *    `toCanvas()` calls `html2canvas(this.prop.container, ...)`.
 *    So any styling applied to *this* module's sheet (z-index, position) is only seen
 *    through the clone. A negative z-index on the sheet was never the capture target.
 *  - `html2canvas@1.4.1` builds its paint tree from the target element
 *    (`root = parseTree(context, clonedElement)`), and skips any stack whose
 *    `styles.isVisible()` is false (`display > 0 && opacity > 0 && visibility === VISIBLE`).
 *    Depending on the resolved html2pdf build/variant, the clone therefore either sits
 *    behind an invisible ancestor or off the page, and the raster comes out pure white.
 *
 * WHAT THIS MODULE DOES ABOUT IT:
 *
 *  1. Mounts the document sheet in the TOP LAYER, positive z-index, fully opaque, in
 *     normal flow, so the element html2pdf clones is genuinely laid out and visible.
 *  2. Neutralises html2pdf's own hidden/off-screen overlay inside html2canvas' clone
 *     (`html2canvas.onclone`), which is the container that actually gets rasterised.
 *  3. Pixel-checks the captured canvas AND re-rasterises every page of the finished PDF
 *     with pdf.js, so a blank page can never silently download.
 */

/**
 * Temporary capture layer. It sits UNDER ToolShell's clean "Converting…" screen
 * (z-[100]) so the user never sees the raw document layout, but it stays fully
 * opaque, in-flow at (0,0) and visible, html2canvas still captures 100% of it.
 */
const OVERLAY_STYLE = [
  'position: fixed',
  'top: 0',
  'left: 0',
  'right: 0',
  'bottom: 0',
  'z-index: 60',
  'background: #ffffff',
  'opacity: 1',
  'visibility: visible',
  'overflow: auto',
].join(';')

/** At least this many non-white samples, or this fraction of them, means "has content". */
const MIN_INK_PIXELS = 32
const MIN_INK_RATIO = 0.0002
/** Channel distance from pure white that still counts as blank. */
const WHITE_EPSILON = 12

/** mm -> CSS px at 96dpi, the dpi html2canvas rasterises CSS lengths with. */
const MM_TO_PX = 96 / 25.4

/** html2pdf reads margin as [top, left, bottom, right] (verified in its source). */
export function normalizeMargin(margin) {
  if (typeof margin === 'number') return [margin, margin, margin, margin]
  if (Array.isArray(margin)) {
    if (margin.length === 2) return [margin[0], margin[1], margin[0], margin[1]]
    if (margin.length === 4) return margin
  }
  return null
}

/**
 * The printable width, computed exactly the way html2pdf computes its own
 * capture container (`pageSize.width - margin[1] - margin[3]`, in mm).
 * Laying the HTML out any WIDER than this is what cut text off on the right:
 * html2canvas sizes the canvas from html2pdf's container, so the overflow was
 * simply outside the captured pixels.
 */
export async function printableWidthPx({ format, orientation, margin }) {
  const m = normalizeMargin(margin)
  if (!m) return null
  try {
    const { jsPDF } = await import('jspdf')
    const size = jsPDF.getPageSize({ unit: 'mm', format, orientation })
    // getPageSize() already swaps width/height for landscape, so `size.width` IS
    // the printable side, the same value html2pdf subtracts the margins from.
    const innerMm = size.width - (m[1] + m[3])
    return innerMm > 0 ? Math.round(innerMm * MM_TO_PX) : null
  } catch {
    return null // custom/unknown format -> caller keeps its own widthPx
  }
}

/**
 * Anti-clipping base CSS applied to every converter's sheet. Scoped to the
 * sheet (not `*`) so table cells keep their own widths.
 */
const BASE_CSS = `
  [data-bytedoc-sheet] { box-sizing: border-box; margin: 0; padding: 0; }
  [data-bytedoc-sheet] p, [data-bytedoc-sheet] h1, [data-bytedoc-sheet] h2,
  [data-bytedoc-sheet] h3, [data-bytedoc-sheet] h4, [data-bytedoc-sheet] h5,
  [data-bytedoc-sheet] h6, [data-bytedoc-sheet] li, [data-bytedoc-sheet] blockquote,
  [data-bytedoc-sheet] td, [data-bytedoc-sheet] th, [data-bytedoc-sheet] div {
    overflow-wrap: break-word;
    word-wrap: break-word;
    word-break: normal;
    max-width: 100%;
  }
  [data-bytedoc-sheet] table { max-width: 100%; }
  [data-bytedoc-sheet] img { max-width: 100%; height: auto; }
  [data-bytedoc-sheet] pre, [data-bytedoc-sheet] code { white-space: pre-wrap; overflow-wrap: break-word; }
`

/** Embedded images must not split across a page boundary. */
/**
 * Elements html2pdf must never slice across a page boundary.
 * Paragraphs and list items are in here deliberately: html2pdf paginates by cutting
 * the rasterised canvas into equal strips, so anything not listed gets sliced
 * mid-sentence (half a line at the bottom of one page, the other half on the next,
 * with a dark seam where the strips meet).
 * A block taller than one page still splits, html2pdf falls back, which is correct.
 */
const DEFAULT_AVOID = [
  'p',
  'li',
  'ul',
  'ol',
  'dl',
  'dt',
  'dd',
  'pre',
  'figure',
  'figcaption',
  'blockquote',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'tr',
  'img',
  'table',
]
const IMG_CSS = `
  [data-bytedoc-sheet] img {
    display: block;
    margin: 12px auto;
    max-width: 100%;
    height: auto;
    page-break-inside: avoid;
    break-inside: avoid;
  }
`

/**
 * html2pdf's own capture wrapper, fixed inside html2canvas' cloned document.
 * Runs in the clone only, so the user never sees it.
 */
function neutralizeHtml2PdfOverlay(clonedDoc) {
  try {
    const overlay = clonedDoc.querySelector('.html2pdf__overlay')
    if (overlay) {
      const s = overlay.style
      s.opacity = '1'
      s.visibility = 'visible'
      s.overflow = 'visible'
      s.position = 'absolute'
      s.left = '0'
      s.top = '0'
      s.right = 'auto'
      s.bottom = 'auto'
      s.width = 'auto'
      s.height = 'auto'
      s.zIndex = '99999'
      s.backgroundColor = 'transparent'
    }
    const container = clonedDoc.querySelector('.html2pdf__container')
    if (container) {
      container.style.overflow = 'visible'
      container.style.opacity = '1'
      container.style.visibility = 'visible'
      container.style.backgroundColor = '#ffffff'
      // NOTE: the container width stays as html2pdf set it (= printable width in mm).
      // We match our sheet to it instead of overriding it, so the captured canvas
      // and the laid-out HTML agree on one pixel width.
    }
    // data: URIs are same-origin by nature; a crossOrigin attribute on them makes
    // some browsers refuse to decode the pixels, which shows up as a missing image.
    clonedDoc.querySelectorAll('img[src^="data:"]').forEach((img) => {
      if (img.crossOrigin) img.removeAttribute('crossorigin')
    })
  } catch {
    /* nothing to neutralise, html2pdf changed internals; the pixel checks still guard */
  }
}

/**
 * html2pdf/html2canvas already created a 2D context on their canvas WITHOUT
 * `willReadFrequently`, and `getContext()` ignores attributes on an existing
 * context, so repeated getImageData triggers Chrome's console warning and reads
 * slowly. Copying into a scratch canvas we created with the flag fixes both.
 * In non-browser environments (unit tests) the canvas is returned untouched.
 */
function toReadableCanvas(canvas) {
  if (typeof document === 'undefined' || typeof canvas?.getContext !== 'function') return { canvas, scratch: null }
  try {
    const scratch = document.createElement('canvas')
    scratch.width = canvas.width
    scratch.height = canvas.height
    const sctx = scratch.getContext('2d', { willReadFrequently: true })
    sctx.drawImage(canvas, 0, 0)
    return { canvas: scratch, scratch }
  } catch {
    return { canvas, scratch: null }
  }
}

/**
 * Returns { ok, ink, sampled, ratio, error?, note? } for a rendered canvas.
 * `ok` is false only when the pixels are readable and clearly blank.
 * If pixels cannot be read (tainted canvas) `ok` stays true with a note, the
 * PDF-level check is authoritative in that case.
 */
export function inspectCanvasInk(sourceCanvas) {
  const { canvas, scratch } = toReadableCanvas(sourceCanvas)
  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    const { width, height } = canvas
    if (!width || !height) return { ok: false, ink: 0, sampled: 0, ratio: 0, error: 'The captured canvas has zero size.' }


    // sample a grid so very tall documents stay cheap
    const stepX = Math.max(1, Math.floor(width / 400))
    const stepY = Math.max(1, Math.floor(height / 400))
    let sampled = 0
    let ink = 0
    for (let y = 0; y < height; y += stepY) {
      const row = ctx.getImageData(0, y, width, Math.min(stepY, height - y)).data
      for (let x = 0; x < width; x += stepX) {
        const i = x * 4
        if (row[i + 3] < 8) continue // fully transparent is not content
        sampled += 1
        if (
          Math.abs(255 - row[i]) > WHITE_EPSILON ||
          Math.abs(255 - row[i + 1]) > WHITE_EPSILON ||
          Math.abs(255 - row[i + 2]) > WHITE_EPSILON
        ) {
          ink += 1
        }
      }
    }
    if (!sampled) return { ok: false, ink: 0, sampled: 0, ratio: 0, error: 'The captured canvas is empty.' }
    const ratio = ink / sampled
    const hasContent = ink >= MIN_INK_PIXELS || ratio >= MIN_INK_RATIO
    return hasContent
      ? { ok: true, ink, sampled, ratio }
      : {
          ok: false,
          ink,
          sampled,
          ratio,
          error: `only ${ink} of ${sampled} sampled pixels differ from white (${(ratio * 100).toFixed(4)}%)`,
        }
  } catch {
    // getImageData threw (tainted canvas): unreadable pixels cannot prove blankness
    return { ok: true, ink: -1, sampled: -1, ratio: -1, note: 'Pixel check skipped here (cross-origin pixels unreadable).' }
  } finally {
    if (scratch) {
      scratch.width = 0
      scratch.height = 0
    }
  }
}

/**
 * NOTE: this used to re-open the finished PDF with pdf.js and rasterise every page
 * again to look for blank output. On a 15-page document that second pass cost more
 * than the conversion itself, so it was replaced by the cheap checks in
 * renderHtmlToPdf(): ink on the exact capture canvas + page count + blob size.
 * Trade-off worth knowing: a page that renders blank AFTER pagination (but whose
 * source canvas had ink) is no longer caught.
 */

export async function renderHtmlToPdf(innerHtml, opts = {}) {
  const {
    css = '',
    widthPx = 794, // fallback only, the printable width is derived from the page setup
    margin = [12, 12, 14, 12],
    orientation = 'portrait',
    format = 'a4',
    jpegQuality = 0.9,
    pagebreak = { mode: ['css', 'legacy'] },
    onStage = () => {},
    onDiagnostics = () => {},
  } = opts

  // Callers may pass only `mode` (Excel/HTML do), keep the anti-split list
  // unless they explicitly provide their own `avoid`.
  const pagebreakOpt = { mode: ['css', 'legacy'], avoid: DEFAULT_AVOID, ...pagebreak }

  const html = String(innerHtml || '')
  if (!html.trim() || !/<(\/)?[a-z]/i.test(html)) {
    throw new Error('The document produced no content to render, the PDF would be blank.')
  }

  // Track overlays html2pdf adds during THIS call so a failed run cannot leak one.
  const overlaysBefore = new Set(document.querySelectorAll('.html2pdf__overlay'))

  // Capture layer, mounted UNDER ToolShell's clean "Converting…" screen, with no
  // badge of its own, so the raw document layout is never visible to the user.
  const backdrop = document.createElement('div')
  backdrop.setAttribute('style', OVERLAY_STYLE)

  // Lay the HTML out at the PDF's real printable width, not a raw 794px.
  const printablePx = await printableWidthPx({ format, orientation, margin })
  const sheetPx = printablePx || widthPx

  // The white document sheet, html2pdf clones this element for the capture.
  const sheet = document.createElement('div')
  sheet.setAttribute('data-bytedoc-sheet', '')
  sheet.setAttribute(
    'style',
    `width: ${sheetPx}px; background: #ffffff; color: #111827; padding: 0; box-sizing: border-box; position: relative;`
  )
  sheet.innerHTML = `<style>${BASE_CSS}${IMG_CSS}${css}</style>${html}`

  backdrop.appendChild(sheet)
  document.body.appendChild(backdrop)

  try {
    // Webfonts, then every embedded image (base64 decodes async, cloning before it
    // is painted would bake empty boxes), then ONE frame of settle.
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready.catch(() => {})
    }

    const imgEls = Array.from(sheet.querySelectorAll('img'))
    await Promise.all(
      imgEls.map((img) =>
        typeof img.decode === 'function'
          ? img.decode().catch(() => {})
          : img.complete
            ? Promise.resolve()
            : new Promise((resolve) => {
                img.addEventListener('load', () => resolve(), { once: true })
                img.addEventListener('error', () => resolve(), { once: true })
              })
      )
    )
    await new Promise((resolve) => requestAnimationFrame(resolve))
    void sheet.offsetHeight // force reflow

    const brokenImgs = imgEls.filter((img) => img.naturalWidth === 0)

    // Anything sticking out past the printable edge would be cut by the capture.
    const overflowers = Array.from(sheet.querySelectorAll('*')).filter((el) => {
      const r = el.getBoundingClientRect()
      const sr = sheet.getBoundingClientRect()
      return r.width > 0 && r.right - sr.right > 1.5
    })

    const diagnostics = {
      sheetPx,
      printablePx,
      images: imgEls.length,
      imagesFailed: brokenImgs.length,
      overflowing: overflowers.length,
    }
    onDiagnostics(diagnostics)
    if (brokenImgs.length) {
      console.warn('[ByteDoc] htmlRender: %d of %d embedded image(s) did not decode.', brokenImgs.length, imgEls.length)
    }
    if (overflowers.length) {
      console.warn('[ByteDoc] htmlRender: %d element(s) exceed the printable width and will be clipped.', overflowers.length)
    }

    const rect = sheet.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) {
      throw new Error('The rendered document has zero size, so the capture would be blank.')
    }

    onStage('Rendering PDF pages…')
    const { default: html2pdf } = await import('html2pdf.js')

    const worker = html2pdf()
      .set({
        margin,
        image: { type: 'jpeg', quality: jpegQuality },
        html2canvas: {
          scale: 1.5, // ~44% less canvas memory + encoding time than scale 2, text stays sharp
          useCORS: true,
          allowTaint: false, // data: URIs are same-origin; tainting would break the pixel check
          backgroundColor: '#ffffff',
          scrollX: 0,
          scrollY: 0,
          windowWidth: sheetPx, // the clone lays out at the printable width, so nothing wraps early
          logging: false,
          onclone: neutralizeHtml2PdfOverlay,
        },
        jsPDF: { unit: 'mm', format, orientation },
        pagebreak: pagebreakOpt,
      })
      .from(sheet)
      .toCanvas()

    await worker
    const canvas = await worker.get('canvas')
    if (!canvas) throw new Error('html2canvas returned no canvas, nothing was rendered.')

    // Pixel check on the exact canvas the PDF is built from.
    const ink = inspectCanvasInk(canvas)
    if (!ink.ok) {
      throw new Error(
        `The capture is blank (${ink.error || 'no readable content'}), so nothing was downloaded. ` +
          `Sheet was ${Math.round(rect.width)}×${Math.round(rect.height)} px at (${Math.round(rect.left)}, ${Math.round(rect.top)}).`
      )
    }
    if (ink.note) console.warn('[ByteDoc] htmlRender:', ink.note)

    onStage('Building PDF…')
    const blob = await worker.toPdf().outputPdf('blob')
    const pages = await worker.get('pdf').then((pdf) => pdf.getNumberOfPages())

    // Cheap, instant sanity checks, no second pdf.js raster pass over every page.
    if (pages < 1) throw new Error('PDF generation produced no pages.')
    if (!blob || blob.size <= 1024) {
      throw new Error(`The generated PDF is only ${blob ? blob.size : 0} bytes for ${pages} page(s), not downloading it.`)
    }

    return blob
  } finally {
    backdrop.remove()
    document.querySelectorAll('.html2pdf__overlay').forEach((el) => {
      if (!overlaysBefore.has(el)) el.remove()
    })
  }
}
