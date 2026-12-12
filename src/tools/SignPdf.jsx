import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Eraser, PenTool, Type, Upload, X } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import { StandardFonts, pdfBlob, pdfLib } from '../lib/pdfjs.js'
import { baseName } from '../lib/files.js'
import { usePdfFile } from '../lib/hooks.js'

export default function SignPdf() {
  const [file, setFile] = useState(null)
  const { pdfDoc, thumbs, loading } = usePdfFile(file)
  const [pageIdx, setPageIdx] = useState(0)
  const [sigDataUrl, setSigDataUrl] = useState(null)
  const [drawing, setDrawing] = useState(false)
  const [placing, setPlacing] = useState(null) // 'sig' | 'text' | 'image'
  const [noteText, setNoteText] = useState('')
  const [placements, setPlacements] = useState([]) // { id, page, x, y, w, h, kind, src?, text? }
  const [fieldValues, setFieldValues] = useState({})
  const [fields, setFields] = useState(null)
  const [disp, setDisp] = useState({ w: 0, h: 0 })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const padRef = useRef(null)
  const lastPt = useRef(null)

  useEffect(() => {
    if (!thumbs.length) return
    const img = new Image()
    img.onload = () => {
      const w = Math.min(560, img.naturalWidth)
      setDisp({ w, h: (img.naturalHeight * w) / img.naturalWidth })
    }
    img.src = thumbs[pageIdx]?.url || thumbs[0].url
  }, [thumbs, pageIdx])

  useEffect(() => {
    if (!pdfDoc) {
      setFields(null)
      return
    }
    try {
      const form = pdfDoc.getForm()
      const list = form
        .getFields()
        .filter((f) => f.constructor.name.includes('TextField'))
        .map((f, i) => ({ key: `${f.getName()}-${i}`, name: f.getName(), value: f.getText() || '' }))
      setFields(list)
    } catch {
      setFields([])
    }
  }, [pdfDoc])

  /* ---------- signature pad ---------- */
  const padPos = (e) => {
    const r = padRef.current.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * padRef.current.width, y: ((e.clientY - r.top) / r.height) * padRef.current.height }
  }
  const padDown = (e) => {
    e.preventDefault()
    setDrawing(true)
    lastPt.current = padPos(e)
  }
  const padMove = (e) => {
    if (!drawing) return
    const ctx = padRef.current.getContext('2d')
    const p = padPos(e)
    ctx.strokeStyle = '#0f172a'
    ctx.lineWidth = 3.2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(lastPt.current.x, lastPt.current.y)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    lastPt.current = p
  }
  const padUp = () => setDrawing(false)
  const commitPad = () => {
    const canvas = padRef.current
    const ctx = canvas.getContext('2d')
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
    let ink = false
    for (let i = 3; i < data.length; i += 4)
      if (data[i] > 0) {
        ink = true
        break
      }
    if (!ink) {
      setError(new Error('Draw your signature on the pad first (or upload an image).'))
      return
    }
    setSigDataUrl(canvas.toDataURL('image/png'))
    setError(null)
  }
  const clearPad = () => {
    const canvas = padRef.current
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height)
    setSigDataUrl(null)
  }
  const uploadSig = (f) => {
    if (!f) return
    const url = URL.createObjectURL(f)
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      const scale = Math.min(1, 600 / img.naturalWidth)
      c.width = img.naturalWidth * scale
      c.height = img.naturalHeight * scale
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      setSigDataUrl(c.toDataURL('image/png'))
    }
    img.src = url
  }

  /* ---------- placement on page ---------- */
  const onAreaClick = (e) => {
    if (!placing) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    const w = placing === 'text' ? disp.w * 0.3 : disp.w * 0.28
    const h = placing === 'text' ? disp.h * 0.06 : disp.h * 0.12
    setPlacements((cur) => [
      ...cur,
      {
        id: Date.now() + Math.random(),
        page: pageIdx,
        x: Math.max(0, Math.min(disp.w - w, x - w / 2)),
        y: Math.max(0, Math.min(disp.h - h, y - h / 2)),
        w,
        h,
        kind: placing,
        src: sigDataUrl,
        text: noteText || 'Signed',
      },
    ])
    setPlacing(null)
  }

  const dragRef = useRef(null)
  const startDrag = (e, pl, kind) => {
    e.preventDefault()
    e.stopPropagation()
    dragRef.current = { sx: e.clientX, sy: e.clientY, pl, kind }
    const move = (ev) => {
      const d = dragRef.current
      if (!d) return
      const dx = ev.clientX - d.sx
      const dy = ev.clientY - d.sy
      setPlacements((cur) =>
        cur.map((x) => {
          if (x.id !== d.pl.id) return x
          if (d.kind === 'move')
            return { ...x, x: Math.max(0, Math.min(disp.w - x.w, x.x + dx)), y: Math.max(0, Math.min(disp.h - x.h, y2clamp(x.y + dy))) }
          const w = Math.max(30, Math.min(disp.w - x.x, x.w + dx))
          const h = Math.max(16, Math.min(disp.h - x.y, x.h + dy))
          return { ...x, w, h }
        })
      )
    }
    const up = () => {
      dragRef.current = null
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const y2clamp = (y) => Math.max(0, Math.min(disp.h - 16, y))

  /* ---------- apply ---------- */
  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const doc = pdfDoc
      const pages = doc.getPages()
      let sigImage = null
      if (sigDataUrl) sigImage = await doc.embedPng(sigDataUrl)
      const font = await doc.embedFont(StandardFonts.Helvetica)

      for (const pl of placements) {
        const page = pages[pl.page]
        const { width: pw, height: ph } = page.getSize()
        const sx = pw / disp.w
        const sy = ph / disp.h
        const pdfY = ph - (pl.y + pl.h) * sy
        if (pl.kind === 'sig' || pl.kind === 'image') {
          if (!sigImage) continue
          page.drawImage(sigImage, { x: pl.x * sx, y: pdfY, width: pl.w * sx, height: pl.h * sy })
        } else if (pl.kind === 'text') {
          const size = Math.max(8, pl.h * sy * 0.7)
          page.drawText(pl.text, { x: pl.x * sx, y: pdfY + (pl.h * sy - size) / 2, size, font, color: pdfLib.rgb(0.06, 0.09, 0.16) })
        }
      }

      const form = doc.getForm()
      let filled = 0
      for (const f of fields || []) {
        const val = fieldValues[f.key]
        if (val === undefined || val === f.value) continue
        try {
          form.getTextField(f.name).setText(val)
          filled++
        } catch {
          /* field may have been removed; skip */
        }
      }
      try {
        form.updateFieldAppearances(font)
      } catch {
        /* fonts without full glyph coverage can throw here */
      }

      const blob = await pdfBlob(doc)
      setResult({
        blob,
        filename: `${baseName(file.name)}_signed.pdf`,
        inputBytes: file.size,
        outputBytes: blob.size,
        note: `${placements.length} placement${placements.length === 1 ? '' : 's'} + ${filled} form field${filled === 1 ? '' : 's'} filled.`,
      })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }


  return (
    <ToolShell
      toolId="sign-pdf"
      files={file ? [file] : []}
      onFiles={(fs) => {
        setFile(fs[0] || null)
        setPlacements([])
        setResult(null)
        setFieldValues({})
        setPageIdx(0)
      }}
      onClear={() => setFile(null)}
      busy={busy || loading}
      progressLabel="Stamping signatures & fields…"
      error={error}
      result={result}
      panel={
        file && pdfDoc && (
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">1 · Create signature</div>
              <canvas
                ref={padRef}
                width={460}
                height={140}
                className="w-full cursor-crosshair touch-none rounded-lg border-2 border-dashed border-slate-300 bg-white"
                onPointerDown={padDown}
                onPointerMove={padMove}
                onPointerUp={padUp}
                onPointerLeave={padUp}
              />
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={commitPad} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
                  <PenTool size={13} /> Use drawing
                </button>
                <button type="button" onClick={clearPad} className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
                  <Eraser size={13} /> Clear
                </button>
                <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
                  <Upload size={13} />
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadSig(e.target.files?.[0])} />
                </label>
              </div>
              {sigDataUrl && (
                <div className="mt-2 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                  <img src={sigDataUrl} alt="signature" className="h-8 w-auto object-contain" /> Signature ready
                </div>
              )}
            </div>

            <div>
              <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">2 · Place on page {pageIdx + 1}</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!sigDataUrl}
                  onClick={() => setPlacing(placing === 'sig' ? null : 'sig')}
                  className={`rounded-lg border px-3 py-2.5 text-xs font-bold transition-colors disabled:opacity-40 ${
                    placing === 'sig' ? 'border-blue-500 bg-blue-600 text-white' : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {placing === 'sig' ? 'Click the page…' : 'Place signature'}
                </button>
                <button
                  type="button"
                  onClick={() => setPlacing(placing === 'text' ? null : 'text')}
                  className={`flex items-center justify-center gap-1 rounded-lg border px-3 py-2.5 text-xs font-bold transition-colors ${
                    placing === 'text' ? 'border-blue-500 bg-blue-600 text-white' : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Type size={13} /> {placing === 'text' ? 'Click the page…' : 'Place text'}
                </button>
              </div>
              {placing === 'text' && (
                <input
                  type="text"
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Text to stamp…"
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              )}
            </div>

            {fields && fields.length > 0 && (
              <div>
                <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">3 · Form fields ({fields.length})</div>
                <div className="thin-scroll max-h-44 space-y-2 overflow-y-auto pr-1">
                  {fields.map((f) => (
                    <div key={f.key}>
                      <label className="block text-[11px] font-semibold text-slate-500">{f.name}</label>
                      <input
                        type="text"
                        defaultValue={f.value}
                        onChange={(e) => setFieldValues((cur) => ({ ...cur, [f.key]: e.target.value }))}
                        className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={run}
              className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
            >
              <PenTool size={17} />
              Apply &amp; download
            </button>
          </div>
        )
      }
    >
      {file && thumbs.length > 0 && (
        <div className="mx-auto w-fit">
          <div className="mb-3 flex items-center justify-center gap-3">
            <button type="button" onClick={() => setPageIdx((p) => Math.max(0, p - 1))} disabled={pageIdx === 0} className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40">
              <ChevronLeft size={16} />
            </button>
            <span className="text-sm font-bold text-ink-900">
              Page {pageIdx + 1} / {thumbs.length}
            </span>
            <button type="button" onClick={() => setPageIdx((p) => Math.min(thumbs.length - 1, p + 1))} disabled={pageIdx >= thumbs.length - 1} className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40">
              <ChevronRight size={16} />
            </button>
          </div>
          <div
            className={`relative touch-none select-none overflow-hidden rounded-xl border-2 bg-white shadow-sm ${placing ? 'cursor-crosshair border-blue-400' : 'border-slate-200'}`}
            style={{ width: disp.w, height: disp.h }}
            onClick={onAreaClick}
          >
            <img src={thumbs[pageIdx]?.url} alt={`Page ${pageIdx + 1}`} className="absolute inset-0 h-full w-full object-contain" draggable={false} />
            {placements
              .filter((p) => p.page === pageIdx)
              .map((p) => (
                <div
                  key={p.id}
                  className="group absolute cursor-move border border-blue-400/60 bg-white/10"
                  style={{ left: p.x, top: p.y, width: p.w, height: p.h }}
                  onPointerDown={(e) => startDrag(e, p, 'move')}
                >
                  {p.kind === 'text' ? (
                    <span className="block truncate px-1 text-sm font-semibold text-ink-900" style={{ lineHeight: `${p.h}px` }}>
                      {p.text}
                    </span>
                  ) : (
                    <img src={p.src} alt="signature" className="h-full w-full object-contain" draggable={false} />
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setPlacements((cur) => cur.filter((x) => x.id !== p.id))
                    }}
                    className="absolute -right-2 -top-2 hidden h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white group-hover:flex"
                  >
                    <X size={11} />
                  </button>
                  <div
                    className="absolute -bottom-1.5 -right-1.5 h-5 w-5 cursor-nwse-resize rounded-sm border-2 border-white bg-blue-600"
                    onPointerDown={(e) => startDrag(e, p, 'resize')}
                  />
                </div>
              ))}
          </div>
        </div>
      )}
    </ToolShell>
  )
}
