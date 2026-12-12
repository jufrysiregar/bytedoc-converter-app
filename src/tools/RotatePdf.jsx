import { useState } from 'react'
import { Check, RotateCcw, RotateCw } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import FileCard from '../components/FileCard.jsx'
import { pdfBlob } from '../lib/pdfjs.js'
import { baseName } from '../lib/files.js'
import { usePdfFile } from '../lib/hooks.js'

export default function RotatePdf() {
  const [file, setFile] = useState(null)
  const { pdfDoc, thumbs, loading } = usePdfFile(file)
  const [rotations, setRotations] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  const onPick = (fs) => {
    setFile(fs[0] || null)
    setRotations([])
    setResult(null)
  }

  const userRot = (i) => rotations[i] || 0
  const setRot = (i, fn) =>
    setRotations((cur) => {
      const next = [...cur]
      next[i] = fn(next[i] || 0)
      return next
    })

  const rotateAll = (delta) =>
    setRotations(() => thumbs.map((_, i) => (((rotations[i] || 0) + delta) % 360 + 360) % 360))

  const apply = async () => {
    setBusy(true)
    setError(null)
    try {
      const pages = pdfDoc.getPages()
      pages.forEach((page, i) => {
        const base = page.getRotation().angle
        page.setRotation({ angle: (base + userRot(i)) % 360 })
      })
      const blob = await pdfBlob(pdfDoc)
      setResult({
        blob,
        filename: `${baseName(file.name)}_rotated.pdf`,
        inputBytes: file.size,
        outputBytes: blob.size,
        note: rotations.some((r) => r) ? 'Individual page rotations applied.' : 'No rotation selected.',
      })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      toolId="rotate-pdf"
      files={file ? [file] : []}
      onFiles={onPick}
      onClear={() => setFile(null)}
      busy={busy || loading}
      progressLabel="Rotating pages…"
      error={error}
      result={result}
      panel={
        file && pdfDoc && (
          <div className="space-y-4">
            <div>
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Rotate all pages</div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => rotateAll(-90)}
                  className="flex flex-col items-center gap-1 rounded-lg border border-slate-200 px-2 py-3 text-xs font-bold text-slate-600 hover:border-blue-400 hover:text-blue-600"
                >
                  <RotateCcw size={18} />
                  90° CCW
                </button>
                <button
                  type="button"
                  onClick={() => rotateAll(90)}
                  className="flex flex-col items-center gap-1 rounded-lg border border-slate-200 px-2 py-3 text-xs font-bold text-slate-600 hover:border-blue-400 hover:text-blue-600"
                >
                  <RotateCw size={18} />
                  90° CW
                </button>
                <button
                  type="button"
                  onClick={() => rotateAll(180)}
                  className="flex flex-col items-center gap-1 rounded-lg border border-slate-200 px-2 py-3 text-xs font-bold text-slate-600 hover:border-blue-400 hover:text-blue-600"
                >
                  <RotateCw size={18} className="scale-x-[-1]" />
                  180°
                </button>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-500">
              Or rotate single pages with the ↻ button on each thumbnail.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={apply}
              className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
            >
              <Check size={17} />
              Apply &amp; download
            </button>
          </div>
        )
      }
    >
      {file && thumbs.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-6">
          {thumbs.map((t, i) => {
            const total = (((pdfDoc?.getPage(i).getRotation().angle || 0) + userRot(i)) % 360 + 360) % 360
            return (
              <FileCard
                key={i}
                url={t.url}
                label={`Page ${i + 1}`}
                footer={`${total}°`}
                rotation={userRot(i)}
                onRotate={() => setRot(i, (r) => (r + 90) % 360)}
              />
            )
          })}
        </div>
      )}
    </ToolShell>
  )
}
