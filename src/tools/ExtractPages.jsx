import { useState } from 'react'
import JSZip from 'jszip'
import { FileOutput } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import PageGrid from '../components/PageGrid.jsx'
import { PDFDocument, pdfBlob } from '../lib/pdfjs.js'
import { baseName } from '../lib/files.js'
import { usePdfFile } from '../lib/hooks.js'

export default function ExtractPages() {
  const [file, setFile] = useState(null)
  const { pdfDoc, thumbs, loading } = usePdfFile(file)
  const [selected, setSelected] = useState(() => new Set())
  const [bundle, setBundle] = useState('single')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  const toggle = (i) =>
    setSelected((cur) => {
      const next = new Set(cur)
      if (next.has(i)) next.delete(i); else next.add(i)
      return next
    })

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const pages = Array.from(selected).sort((a, b) => a - b)
      if (!pages.length) throw new Error('Select at least one page to extract.')
      if (bundle === 'single') {
        const out = await PDFDocument.create()
        const copied = await out.copyPages(pdfDoc, pages)
        copied.forEach((p) => out.addPage(p))
        const blob = await pdfBlob(out)
        setResult({
          blob,
          filename: `${baseName(file.name)}_extracted.pdf`,
          inputBytes: file.size,
          outputBytes: blob.size,
          note: `${pages.length} pages extracted into one PDF.`,
        })
      } else {
        const zip = new JSZip()
        for (const p of pages) {
          const out = await PDFDocument.create()
          const copied = await out.copyPages(pdfDoc, [p])
          out.addPage(copied[0])
          zip.file(`${baseName(file.name)}_page_${p + 1}.pdf`, await pdfBlob(out))
        }
        const blob = await zip.generateAsync({ type: 'blob' })
        setResult({
          blob,
          filename: `${baseName(file.name)}_extracted.zip`,
          inputBytes: file.size,
          outputBytes: blob.size,
          note: `${pages.length} pages exported as individual PDFs in a ZIP.`,
        })
      }
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      toolId="extract-pages"
      files={file ? [file] : []}
      onFiles={(fs) => {
        setFile(fs[0] || null)
        setSelected(new Set())
        setResult(null)
      }}
      onClear={() => {
        setFile(null)
        setSelected(new Set())
      }}
      busy={busy || loading}
      progressLabel="Extracting pages…"
      error={error}
      result={result}
      panel={
        file && pdfDoc && (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-4 text-center">
              <div className="text-2xl font-extrabold text-ink-900">{selected.size}</div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">pages selected</div>
            </div>
            <fieldset className="space-y-2">
              {[
                { id: 'single', label: 'One PDF file', hint: 'All selected pages in a single document' },
                { id: 'zip', label: 'ZIP of individual PDFs', hint: 'Each selected page as its own file' },
              ].map((opt) => (
                <label
                  key={opt.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                    bundle === opt.id ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="bundle"
                    className="mt-0.5 h-4 w-4 accent-blue-600"
                    checked={bundle === opt.id}
                    onChange={() => setBundle(opt.id)}
                  />
                  <span>
                    <span className="block text-sm font-bold text-ink-900">{opt.label}</span>
                    <span className="block text-xs text-slate-500">{opt.hint}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <button
              type="button"
              disabled={!selected.size || busy}
              onClick={run}
              className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
            >
              <FileOutput size={17} />
              Extract pages
            </button>
          </div>
        )
      }
    >
      {file && !loading && thumbs.length > 0 && (
        <PageGrid
          items={thumbs.map((t, i) => ({ key: i, label: `Page ${i + 1}`, url: t.url, selected: selected.has(i) }))}
          onSelect={(_, i) => toggle(i)}
        />
      )}
      {loading && (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-[3/4] animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      )}
    </ToolShell>
  )
}
