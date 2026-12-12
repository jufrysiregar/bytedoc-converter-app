import { useEffect, useRef, useState } from 'react'
import { BoxSelect, Check } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import { pdfBlob } from '../lib/pdfjs.js'
import { baseName } from '../lib/files.js'
import { usePdfFile } from '../lib/hooks.js'

export default function CropPdf() {
  const [file, setFile] = useState(null)
  const { pdfDoc, thumbs, loading } = usePdfFile(file)
  const [disp, setDisp] = useState({ w: 0, h: 0 })
  const [box, setBox] = useState(null) // display coords
  const [scope, setScope] = useState('all')
  const [pageIdx, setPageIdx] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const imgRef = useRef(null)
  const areaRef = useRef(null)

  useEffect(() => {
    if (!thumbs.length) return
    const img = new Image()
    img.onload = () => {
      const w = Math.min(460, img.naturalWidth)
      const scale = w / img.naturalWidth
      const d = { w, h: img.naturalHeight * scale }
      setDisp(d)
      setBox({ x: d.w * 0.08, y: d.h * 0.08, w: d.w * 0.84, h: d.h * 0.84 })
    }
    img.src = thumbs[0].url
  }, [thumbs])

  const drag = useRef(null)
  const onPointerDown = (e, kind) => {
    e.preventDefault()
    e.stopPropagation()
    drag.current = { kind, sx: e.clientX, sy: e.clientY, box0: { ...box } }
    const move = (ev) => {
      const d = drag.current
      if (!d) return
      const dx = ev.clientX - d.sx
      const dy = ev.clientY - d.sy
      setBox(() => {
        const b = d.box0
        if (d.kind === 'move') {
          return { ...b, x: Math.max(0, Math.min(disp.w - b.w, b.x + dx)), y: Math.max(0, Math.min(disp.h - b.h, b.y + dy)) }
        }
        const w = Math.max(40, Math.min(disp.w - b.x, b.w + dx))
        const h = Math.max(40, Math.min(disp.h - b.y, b.h + dy))
        return { ...b, w, h }
      })
    }
    const up = () => {
      drag.current = null
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      if (!box || !disp.w) throw new Error('Crop area not ready yet.')
      const page = pdfDoc.getPage(pageIdx)
      const { width: pw, height: ph } = page.getSize()
      const sx = pw / disp.w
      const sy = ph / disp.h
      const llx = box.x * sx
      const lly = ph - (box.y + box.h) * sy // PDF origin is bottom-left
      const width = box.w * sx
      const height = box.h * sy
      const targets = scope === 'all' ? pdfDoc.getPages() : [page]
      targets.forEach((p) => p.setCropBox(llx, lly, width, height))
      const blob = await pdfBlob(pdfDoc)
      setResult({
        blob,
        filename: `${baseName(file.name)}_cropped.pdf`,
        inputBytes: file.size,
        outputBytes: blob.size,
        note: `CropBox applied to ${targets.length} page${targets.length === 1 ? '' : 's'}. Content outside the box is hidden.`,
      })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      toolId="crop-pdf"
      files={file ? [file] : []}
      onFiles={(fs) => {
        setFile(fs[0] || null)
        setBox(null)
        setResult(null)
      }}
      onClear={() => setFile(null)}
      busy={busy || loading}
      progressLabel="Applying crop…"
      error={error}
      result={result}
      panel={
        file && pdfDoc && box && (
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Apply to</div>
              <div className="space-y-1.5">
                {[
                  { id: 'all', label: `All pages (${pdfDoc.getPageCount()})` },
                  { id: 'one', label: `Only page ${pageIdx + 1}` },
                ].map((o) => (
                  <label
                    key={o.id}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm font-semibold transition-colors ${
                      scope === o.id ? 'border-blue-500 bg-blue-50/50 text-ink-900' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <input type="radio" name="crop-scope" className="h-4 w-4 accent-blue-600" checked={scope === o.id} onChange={() => setScope(o.id)} />
                    {o.label}
                  </label>
                ))}
              </div>
            </div>
            {scope === 'one' && (
              <select
                value={pageIdx}
                onChange={(e) => setPageIdx(+e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
              >
                {thumbs.map((_, i) => (
                  <option key={i} value={i}>
                    Page {i + 1}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={run}
              className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
            >
              <Check size={17} />
              Crop &amp; download
            </button>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Drag the box to move it, the red handle to resize. This sets the page CropBox, the usual way viewers
              trim margins.
            </p>
          </div>
        )
      }
    >
      {file && thumbs.length > 0 && box && (
        <div className="flex justify-center">
          <div ref={areaRef} className="relative touch-none select-none overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm" style={{ width: disp.w, height: disp.h }}>
            <img ref={imgRef} src={thumbs[scope === 'one' ? pageIdx : 0]?.url} alt="page" className="absolute inset-0 h-full w-full object-contain" draggable={false} />
            <div
              className="pointer-events-none absolute inset-0 bg-ink-900/55"
              style={{
                clipPath: `polygon(0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${box.x}px ${box.y}px, ${box.x}px ${box.y + box.h}px, ${box.x + box.w}px ${box.y + box.h}px, ${box.x + box.w}px ${box.y}px, ${box.x}px ${box.y}px)`,
              }}
            />
            <div className="absolute cursor-move border-2 border-white shadow-lg" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} onPointerDown={(e) => onPointerDown(e, 'move')}>
              <div className="absolute -bottom-1.5 -right-1.5 h-6 w-6 cursor-nwse-resize rounded-sm border-2 border-white bg-blue-600" onPointerDown={(e) => onPointerDown(e, 'resize')} />
            </div>
          </div>
        </div>
      )}
      {file && !box && <div className="mx-auto max-w-md animate-pulse rounded-2xl bg-slate-100" style={{ height: 320 }} />}
      <div className="mt-3 text-center text-xs text-slate-400">
        <BoxSelect size={12} className="mb-0.5 mr-1 inline" />
        Page {scope === 'one' ? pageIdx + 1 : '1'} shown, drag the crop box over the area to keep.
      </div>
    </ToolShell>
  )
}
