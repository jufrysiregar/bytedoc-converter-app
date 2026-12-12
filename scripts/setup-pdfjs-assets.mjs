/**
 * Copies the pdf.js CMap tables and standard font data from node_modules into
 * public/pdfjs/ so text extraction of embedded Identity-H subset fonts (the
 * ones Word / LibreOffice / Python PDF writers produce) decodes correctly
 * WITHOUT any CDN. Same-origin paths are what src/lib/pdfjs.js passes into
 * getDocument as cMapUrl / standardFontDataUrl.
 *
 * Idempotent and never fatal: a missing node_modules copy (offline install)
 * must not break `npm install`.
 */
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const pkg = path.join(root, 'node_modules', 'pdfjs-dist')
const out = path.join(root, 'public', 'pdfjs')

function log(msg) {
  console.log(`[pdfjs-assets] ${msg}`)
}

if (!fs.existsSync(pkg)) {
  log('pdfjs-dist not installed yet, nothing to do')
  process.exit(0)
}

let copied = 0
let skipped = 0

function mirror(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) {
    log(`MISSING source ${path.relative(root, srcDir)} - skipped`)
    return
  }
  fs.mkdirSync(destDir, { recursive: true })
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue
    const from = path.join(srcDir, entry.name)
    const to = path.join(destDir, entry.name)
    if (fs.existsSync(to) && fs.statSync(to).size === fs.statSync(from).size) {
      skipped++
      continue
    }
    fs.copyFileSync(from, to)
    copied++
  }
}

try {
  mirror(path.join(pkg, 'cmaps'), path.join(out, 'cmaps'))
  mirror(path.join(pkg, 'standard_fonts'), path.join(out, 'standard_fonts'))
  const total = (fs.readdirSync(path.join(out, 'cmaps')).length || 0) + (fs.readdirSync(path.join(out, 'standard_fonts')).length || 0)
  log(`done: ${copied} copied, ${skipped} already present (${total} files on disk)`)
} catch (e) {
  log(`WARNING: ${e.message} - converters still work, just without local cmap fallback`)
}
