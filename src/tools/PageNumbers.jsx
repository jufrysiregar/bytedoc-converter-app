import { useState } from 'react'
import { Hash } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import FileCard from '../components/FileCard.jsx'
import { StandardFonts, pdfLib, pdfBlob } from '../lib/pdfjs.js'
import { baseName } from '../lib/files.js'
import { usePdfFile } from '../lib/hooks.js'

const V_POS = ['bottom', 'top']
const H_POS = ['left', 'center', 'right']

export default function PageNumbers() {
  const [file, setFile] = useState(null)
  const { pdfDoc, thumbs, loading } = usePdfFile(file)
  const [vPos, setVPos] = useState('bottom')
  const [hPos, setHPos] = useState('center')
  const [start, setStart] = useState(1)
  const [fontSize, setFontSize] = useState(11)
  const [format, setFormat] = useState('plain')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
      const pages = pdfDoc.getPages()
      const total = pages.length
      pages.forEach((page, i) => {
        const n = (parseInt(start, 10) || 1) + i
        const label =
          format === 'plain' ? `${n}` : format === 'page' ? `Page ${n}` : `${n} of ${total}`
        const { width } = font.widthOfTextAtSize(label, fontSize)
        const { width: pw, height: ph } = page.getSize()
        const margin = 28
        const x = hPos === 'left' ? margin : hPos === 'center' ? (pw - width) / 2 : pw - margin - width
        const y = vPos === 'bottom' ? margin : ph - margin - fontSize
        page.drawText(label, { x, y, size: fontSize, font, color: pdfLib.rgb(0.1, 0.1, 0.15) })
      })
      const blob = await pdfBlob(pdfDoc)
      setResult({
        blob,
        filename: `${baseName(file.name)}_numbered.pdf`,
        inputBytes: file.size,
        outputBytes: blob.size,
        note: `${total} pages numbered from ${start}.`,
      })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      toolId="page-numbers"
      files={file ? [file] : []}
      onFiles={(fs) => {
        setFile(fs[0] || null)
        setResult(null)
      }}
      onClear={() => setFile(null)}
      busy={busy || loading}
      progressLabel="Stamping page numbers…"
      error={error}
      result={result}
      panel={
        file && pdfDoc && (
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Position</div>
              <div className="grid grid-cols-3 gap-1.5">
                {V_POS.slice().reverse().flatMap((v) =>
                  H_POS.map((h) => (
                    <button
                      key={`${v}-${h}`}
                      type="button"
                      onClick={() => {
                        setVPos(v)
                        setHPos(h)
                      }}
                      className={`h-10 rounded-lg border text-[10px] font-bold transition-colors ${
                        vPos === v && hPos === h
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-slate-200 text-slate-400 hover:border-slate-300'
                      }`}
                    >
                      {v === 'top' ? '↑' : '↓'} {h[0].toUpperCase()}
                    </button>
                  ))
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Start at</label>
                <input
                  type="number"
                  min={0}
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Font size</label>
                <input
                  type="number"
                  min={6}
                  max={48}
                  value={fontSize}
                  onChange={(e) => setFontSize(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Format</div>
              <div className="space-y-1.5">
                {[
                  { id: 'plain', label: '1, 2, 3…' },
                  { id: 'page', label: 'Page 1, Page 2…' },
                  { id: 'of', label: '1 of N, 2 of N…' },
                ].map((f) => (
                  <label
                    key={f.id}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                      format === f.id ? 'border-blue-500 bg-blue-50/50 text-ink-900' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <input type="radio" name="numfmt" className="h-4 w-4 accent-blue-600" checked={format === f.id} onChange={() => setFormat(f.id)} />
                    {f.label}
                  </label>
                ))}
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={run}
              className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
            >
              <Hash size={17} />
              Add page numbers
            </button>
          </div>
        )
      }
    >
      {file && thumbs.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-6">
          {thumbs.map((t, i) => (
            <FileCard
              key={i}
              url={t.url}
              label={`Page ${i + 1}`}
              overlay={
                <span
                  className={`absolute text-[10px] font-bold text-blue-600 ${vPos === 'bottom' ? 'bottom-1' : 'top-1'} ${
                    hPos === 'left' ? 'left-2' : hPos === 'center' ? 'left-1/2 -translate-x-1/2' : 'right-2'
                  }`}
                >
                  {format === 'plain' ? (parseInt(start, 10) || 1) + i : format === 'page' ? `Page ${(parseInt(start, 10) || 1) + i}` : `${(parseInt(start, 10) || 1) + i} of ${thumbs.length}`}
                </span>
              }
            />
          ))}
        </div>
      )}
    </ToolShell>
  )
}
