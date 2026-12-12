import { useState } from 'react'
import { FileMinus } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import PageGrid from '../components/PageGrid.jsx'
import { PDFDocument, pdfBlob } from '../lib/pdfjs.js'
import { baseName } from '../lib/files.js'
import { usePdfFile } from '../lib/hooks.js'

export default function RemovePages() {
  const [file, setFile] = useState(null)
  const { pdfDoc, thumbs, loading } = usePdfFile(file)
  const pageCount = thumbs.length
  const [removed, setRemoved] = useState(() => new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  const toggle = (i) =>
    setRemoved((cur) => {
      const next = new Set(cur)
      if (next.has(i)) next.delete(i); else next.add(i)
      return next
    })

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const keep = Array.from({ length: pageCount }, (_, i) => i).filter((i) => !removed.has(i))
      if (!keep.length) throw new Error('You cannot remove every page, the PDF would be empty.')
      const out = await PDFDocument.create()
      const copied = await out.copyPages(pdfDoc, keep)
      copied.forEach((p) => out.addPage(p))
      const blob = await pdfBlob(out)
      setResult({
        blob,
        filename: `${baseName(file.name)}_clean.pdf`,
        inputBytes: file.size,
        outputBytes: blob.size,
        note: `${removed.size} page${removed.size === 1 ? '' : 's'} removed, ${keep.length} kept.`,
      })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      toolId="remove-pages"
      files={file ? [file] : []}
      onFiles={(fs) => {
        setFile(fs[0] || null)
        setRemoved(new Set())
        setResult(null)
      }}
      onClear={() => {
        setFile(null)
        setRemoved(new Set())
      }}
      busy={busy || loading}
      progressLabel="Rebuilding PDF…"
      error={error}
      result={result}
      panel={
        file && pdfDoc && (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-4 text-center">
              <div className="text-2xl font-extrabold text-ink-900">{removed.size}</div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                pages marked for removal
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-500">
              Click a page thumbnail to mark or unmark it. Marked pages are dimmed and will not appear in the
              downloaded PDF.
            </p>
            <button
              type="button"
              disabled={!removed.size || busy}
              onClick={run}
              className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
            >
              <FileMinus size={17} />
              Remove {removed.size || ''} page{removed.size === 1 ? '' : 's'}
            </button>
            {removed.size > 0 && (
              <button
                type="button"
                onClick={() => setRemoved(new Set())}
                className="w-full rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Clear selection
              </button>
            )}
          </div>
        )
      }
    >
      {file && !loading && thumbs.length > 0 && (
        <PageGrid
          items={thumbs.map((t, i) => ({ key: i, label: `Page ${i + 1}`, url: t.url, selected: removed.has(i) }))}
          onSelect={(_, i) => toggle(i)}
        />
      )}
      {loading && (
        <div className="flex flex-wrap items-center justify-center gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-[275px] w-[200px] animate-pulse rounded-xl bg-white/70 shadow-md" />
          ))}
        </div>
      )}
    </ToolShell>
  )
}
