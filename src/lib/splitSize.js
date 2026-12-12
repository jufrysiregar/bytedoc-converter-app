/**
 * Size-bounded page packing for Split PDF's "Ukuran / Size" tab.
 *
 * Pages are packed into consecutive parts and every candidate is measured with a
 * real pdf-lib save(), so "under 2 MB" means the FILE that gets downloaded, not
 * an estimate. A single page that is already bigger than the target still gets
 * its own part (it can never fit, and dropping it would silently lose content).
 *
 * Pure pdf-lib, so it runs (and is tested) in Node exactly like in the browser.
 */

/* Measured with the SAME option the download uses (pdfBlob default), so the
   number in the UI is the number in the file. Note: when a document shares big
   resources (embedded font/scan image) across pages, pdf-lib copies them into
   every part, so one page can already exceed the target, the caller must show
   that honestly instead of pretending the cap was met. */
const USE_OBJECT_STREAMS = false

/** Build one part document from the given 0-based page indices. */
export async function buildPart(pdfDoc, indices) {
  const { PDFDocument } = await import('pdf-lib')
  const out = await PDFDocument.create()
  const copied = await out.copyPages(pdfDoc, indices)
  copied.forEach((p) => out.addPage(p))
  return out
}

async function sizeOf(pdfDoc, indices) {
  const part = await buildPart(pdfDoc, indices)
  const bytes = await part.save({ useObjectStreams: USE_OBJECT_STREAMS })
  return bytes.length
}

/**
 * @param pdfDoc a loaded pdf-lib PDFDocument
 * @param targetBytes maximum bytes per output file
 * @returns {Promise<{groups:number[][], sizes:number[]}>} consecutive page-index
 *          groups plus the measured size of each group
 */
export async function splitByMaxSize(pdfDoc, targetBytes, onProgress) {
  const n = pdfDoc.getPageCount()
  const target = Math.max(1024, Math.floor(targetBytes))
  const groups = []
  const sizes = []
  let current = []
  let currentSize = 0

  for (let i = 0; i < n; i++) {
    onProgress?.(i / n)
    const candidate = current.concat([i])
    const size = await sizeOf(pdfDoc, candidate)
    if (size <= target) {
      current = candidate
      currentSize = size
      continue
    }
    if (current.length === 0) {
      // this page alone is already over the target: it must stand on its own
      groups.push(candidate)
      sizes.push(size)
      current = []
      currentSize = 0
      continue
    }
    groups.push(current)
    sizes.push(currentSize)
    current = [i]
    currentSize = await sizeOf(pdfDoc, current)
    if (currentSize > target) {
      // oversized single page right after a break: keep it as its own part
      groups.push(current)
      sizes.push(currentSize)
      current = []
      currentSize = 0
    }
  }
  if (current.length) {
    groups.push(current)
    sizes.push(currentSize)
  }
  onProgress?.(1)
  return { groups, sizes }
}
