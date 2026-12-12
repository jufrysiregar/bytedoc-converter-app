import { useState } from 'react'
import ToolShell from '../components/ToolShell.jsx'
import DocumentFileCards from '../components/DocumentFileCards.jsx'
import { renderHtmlToPdf } from '../lib/htmlRender.js'
import { dropAt, mergeFiles, packOutputs } from '../lib/multiOut.js'
import { baseName } from '../lib/files.js'
import { useT, tf } from '../lib/i18n.js'

/**
 * mammoth calls `options.convertImage(image, messages)` for every embedded image.
 * Passing `true` is NOT a valid value: the call throws, mammoth's
 * `recoveringConvertImage()` swallows the error into `messages`, and every image
 * silently vanishes from the PDF. We build the <img> ourselves so the base64 data
 * URI also carries the anti-clipping / anti-pagination styles.
 */
const IMG_STYLE =
  'max-width:100%;height:auto;display:block;margin:12px auto;page-break-inside:avoid;break-inside:avoid;'

const DOC_CSS = `
.docx-body { font-family: Georgia, 'Times New Roman', serif; font-size: 12.5pt; line-height: 1.55; color: #111827; }
.docx-body h1 { font-size: 20pt; margin: 14pt 0 8pt; break-after: avoid; page-break-after: avoid; }
.docx-body h2 { font-size: 16pt; margin: 12pt 0 6pt; break-after: avoid; page-break-after: avoid; }
.docx-body h3 { font-size: 13.5pt; margin: 10pt 0 5pt; break-after: avoid; page-break-after: avoid; }
.docx-body h1, .docx-body h2, .docx-body h3 { break-inside: avoid; page-break-inside: avoid; }
.docx-body p { margin: 0 0 8pt; orphans: 2; widows: 2; break-inside: avoid; page-break-inside: avoid; }
.docx-body li { break-inside: avoid; page-break-inside: avoid; }
.docx-body ul, .docx-body ol { break-inside: avoid; page-break-inside: avoid; }
.docx-body pre, .docx-body figure, .docx-body figcaption { break-inside: avoid; page-break-inside: avoid; }
.docx-body table { width: 100% !important; max-width: 100%; border-collapse: collapse; table-layout: fixed; margin: 12px 0; font-size: 9.5pt; }
.docx-body th, .docx-body td { border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top; overflow-wrap: break-word; word-wrap: break-word; }
.docx-body th { background-color: #f1f5f9; font-weight: 600; text-align: left; }
.docx-body tr { break-inside: avoid; page-break-inside: avoid; }
.docx-body img { max-width: 100%; height: auto; display: block; margin: 12px auto; break-inside: avoid; page-break-inside: avoid; }
.docx-body blockquote { margin: 12px 0; padding-left: 12px; border-left: 3px solid #cbd5e1; break-inside: avoid; }
`

// Pagination rules live in htmlRender.js (DEFAULT_AVOID), one list for every
// HTML->PDF converter, so a fix there cannot be silently overridden here.

/** Read one .docx into styled HTML, with the embedded images inlined. */
async function readDocx(file) {
  const mammoth = await import('mammoth').then((m) => m.default ?? m)
  const { value, messages } = await mammoth.convertToHtml(
    { arrayBuffer: await file.arrayBuffer() },
    {
      convertImage: mammoth.images.imgElement((image) =>
        image.readAsBase64String().then((base64) => ({
          src: `data:${image.contentType};base64,${base64}`,
          style: IMG_STYLE,
        }))
      ),
    }
  )
  if (!value || !value.trim()) throw new Error(`${file.name}: no readable content, it may be images-only or empty`)
  const warned = (messages || []).filter((m) => m && (m.type === 'error' || m.type === 'warning'))
  return { html: value, images: (value.match(/<img\b/gi) || []).length, warnings: warned.length }
}

export default function DocxToPdf() {
  const { t } = useT()
  const [files, setFiles] = useState([])
  const [docs, setDocs] = useState([]) // aligned with files by index
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState('')
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  const onPick = async (incoming) => {
    const fresh = mergeFiles(files, incoming)
    setResult(null)
    setError(null)
    if (fresh.length === files.length) return
    const added = fresh.slice(files.length)
    setFiles(fresh)
    setBusy(true)
    try {
      const parsed = []
      for (const f of added) {
        setStage(`Membaca ${f.name}...`)
        parsed.push(await readDocx(f))
      }
      setDocs((prev) => [...prev, ...parsed])
    } catch (e) {
      /* roll the failed batch back so the cards and the parsed list stay aligned */
      setFiles((prev) => prev.slice(0, fresh.length - added.length))
      setError(e)
    } finally {
      setBusy(false)
      setStage('')
    }
  }

  const removeAt = (i) => {
    setFiles((prev) => dropAt(prev, i))
    setDocs((prev) => dropAt(prev, i))
    setResult(null)
  }

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const outputs = []
      for (let i = 0; i < docs.length; i += 1) {
        setStage(docs.length > 1 ? `Konversi ${i + 1} dari ${docs.length}...` : 'Mengonversi...')
        let diag = null
        const blob = await renderHtmlToPdf(`<div class="docx-body">${docs[i].html}</div>`, {
          css: DOC_CSS,
          margin: [12, 12, 14, 12],
          format: 'a4',
          orientation: 'portrait',
          onStage: setStage,
          onDiagnostics: (d) => {
            diag = d
          },
        })
        outputs.push({ blob, filename: `${baseName(files[i].name)}.pdf`, diag, stats: docs[i] })
      }
      const packed = await packOutputs(outputs, 'ByteDoc_Word_to_PDF.zip')
      setResult({ ...packed, inputBytes: files.reduce((n, f) => n + f.size, 0), outputBytes: packed.blob.size })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
      setStage('')
    }
  }

  return (
    <ToolShell
      toolId="word-to-pdf"
      files={files}
      onFiles={onPick}
      onClear={() => {
        setFiles([])
        setDocs([])
      }}
      busy={busy}
      progressLabel={stage || t('ui.converting')}
      error={error}
      result={result}
      panel={files.length > 1 && <div className="text-xs text-slate-500">{tf('ui.filesCount', { n: files.length })}</div>}
      cta={{
        label: t('convert.toPdf'),
        onClick: run,
        disabled: docs.length === 0,
      }}
    >
      {files.length > 0 && <DocumentFileCards files={files} onRemove={removeAt} />}
    </ToolShell>
  )
}
