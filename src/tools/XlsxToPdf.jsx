import { useState } from 'react'
import ToolShell from '../components/ToolShell.jsx'
import DocumentFileCards from '../components/DocumentFileCards.jsx'
import { renderHtmlToPdf } from '../lib/htmlRender.js'
import { dropAt, mergeFiles, packOutputs } from '../lib/multiOut.js'
import { baseName } from '../lib/files.js'
import { useT, tf } from '../lib/i18n.js'

const TABLE_CSS = `
.xlsx-body { font-family: 'Segoe UI', Arial, sans-serif; color: #111827; }
.xlsx-body h2 { font-size: 14pt; margin: 0 0 8pt; color: #0f172a; }
.xlsx-body table { border-collapse: collapse; width: 100%; margin-bottom: 16pt; font-size: 9pt; }
.xlsx-body td, .xlsx-body th { border: 1px solid #cbd5e1; padding: 3pt 5pt; max-width: 220px; overflow: hidden; text-overflow: ellipsis; }
.xlsx-body tr { page-break-inside: avoid; }
.xlsx-body thead { background: #f1f5f9; }
.xlsx-sheet { page-break-after: always; }
`

/** Read one workbook into sheet HTML; wide sheets are scaled by the renderer. */
async function readWorkbook(file) {
  const XLSX = (await import('xlsx')).default ?? (await import('xlsx'))
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' })
  return wb.SheetNames.map((name) => ({
    name,
    html: XLSX.utils.sheet_to_html(wb.Sheets[name], { header: '', footer: '' }),
  }))
}

export default function XlsxToPdf() {
  const { t } = useT()
  const [files, setFiles] = useState([])
  const [books, setBooks] = useState([]) // [{name, sheets:[{name, html}]}] aligned with files
  const [orientation, setOrientation] = useState('auto')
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
        parsed.push({ name: f.name, sheets: await readWorkbook(f) })
      }
      setBooks((prev) => [...prev, ...parsed])
    } catch (e) {
      setFiles((prev) => prev.slice(0, fresh.length - added.length))
      setError(e)
    } finally {
      setBusy(false)
      setStage('')
    }
  }

  const removeAt = (i) => {
    setFiles((prev) => dropAt(prev, i))
    setBooks((prev) => dropAt(prev, i))
    setResult(null)
  }

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const outputs = []
      for (let i = 0; i < books.length; i += 1) {
        setStage(books.length > 1 ? `Konversi ${i + 1} dari ${books.length}...` : 'Mengonversi...')
        /* "auto" keeps the historical landscape default, which suits spreadsheets */
        const orient = orientation === 'auto' ? 'landscape' : orientation
        const blob = await renderHtmlToPdf(
          `<div class="xlsx-body">${books[i].sheets
            .map((s) => `<section class="xlsx-sheet"><h2>${s.name}</h2>${s.html}</section>`)
            .join('')}</div>`,
          {
            css: TABLE_CSS,
            widthPx: 1000,
            margin: [8, 8, 10, 8],
            format: 'a4',
            orientation: orient,
            jpegQuality: 0.95,
            pagebreak: { mode: ['css', 'legacy'] },
            onStage: setStage,
          }
        )
        outputs.push({ blob, filename: `${baseName(files[i].name)}.pdf` })
      }
      const packed = await packOutputs(outputs, 'ByteDoc_Excel_to_PDF.zip')
      setResult({ ...packed, inputBytes: files.reduce((n, f) => n + f.size, 0), outputBytes: packed.blob.size })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
      setStage('')
    }
  }

  const sheets = books.reduce((n, b) => n + b.sheets.length, 0)

  return (
    <ToolShell
      toolId="excel-to-pdf"
      files={files}
      onFiles={onPick}
      onClear={() => {
        setFiles([])
        setBooks([])
      }}
      busy={busy}
      progressLabel={stage || t('ui.converting')}
      error={error}
      result={result}
      panel={
        files.length > 0 && (
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">{t('ui.orientation')}</div>
              <div className="grid grid-cols-3 gap-2">
                {['auto', 'landscape', 'portrait'].map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => setOrientation(o)}
                    className={`rounded-lg border px-2 py-2.5 text-[13px] font-semibold transition-colors ${
                      orientation === o ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {t(`ui.${o}`)}
                  </button>
                ))}
              </div>
            </div>
            {sheets > 0 && <div className="text-xs text-slate-500">{tf('ui.sheetsCount', { n: sheets })}</div>}
          </div>
        )
      }
      cta={{
        label: t('convert.toPdf'),
        onClick: run,
        disabled: books.length === 0,
      }}
    >
      {files.length > 0 && <DocumentFileCards files={files} onRemove={removeAt} />}
    </ToolShell>
  )
}
