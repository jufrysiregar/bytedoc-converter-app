import { useEffect, useRef, useState } from 'react'
import { GitCompareArrows, Highlighter, Trash2 } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import { openPdfJs, pdfLib, renderPageToCanvas } from '../lib/pdfjs.js'
import { diffLines } from '../lib/diff.js'
import { pdfToText } from '../lib/pdfjs.js'
import { formatBytes } from '../lib/files.js'

/* ================= Redact mode ================= */

function RedactMode() {
  const [file, setFile] = useState(null)
  const [thumb, setThumb] = useState(null) // { url, w, h } of current page
  const [numPages, setNumPages] = useState(0)
  const [pageIdx, setPageIdx] = useState(0)
  const [boxes, setBoxes] = useState({}) // page -> [{x,y,w,h}] display coords
  const [disp, setDisp] = useState({ w: 0, h: 0 })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const areaRef = useRef(null)
  const bytesRef = useRef(null)
  const draw = useRef(null)
  const [live, setLive] = useState(null)

  useEffect(() => {
    if (!file) return
    let cancelled = false
    ;(async () => {
      try {
        bytesRef.current = new Uint8Array(await file.arrayBuffer())
        const pdf = await openPdfJs(bytesRef.current.slice())
        const urls = []
        for (let i = 1; i <= pdf.numPages; i++) {
          const { canvas } = await renderPageToCanvas(pdf, i, 1.6)
          urls.push({ url: canvas.toDataURL('image/png'), w: canvas.width, h: canvas.height })
          canvas.width = 0
          canvas.height = 0
        }
        await pdf.destroy()
        if (!cancelled) {
          setThumb(urls)
          setNumPages(urls.length)
        }
      } catch (e) {
        if (!cancelled) setError(e)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [file])

  useEffect(() => {
    if (!thumb?.[pageIdx]) return
    const img = new Image()
    img.onload = () => {
      const w = Math.min(520, img.naturalWidth)
      setDisp({ w, h: (img.naturalHeight * w) / img.naturalWidth })
    }
    img.src = thumb[pageIdx].url
  }, [thumb, pageIdx])

  const onDown = (e) => {
    const r = areaRef.current.getBoundingClientRect()
    draw.current = { x: e.clientX - r.left, y: e.clientY - r.top }
    setLive({ ...draw.current, w: 0, h: 0 })
    const move = (ev) => {
      const d = draw.current
      if (!d) return
      const x2 = Math.max(0, Math.min(disp.w, ev.clientX - r.left))
      const y2 = Math.max(0, Math.min(disp.h, ev.clientY - r.top))
      setLive({ x: Math.min(d.x, x2), y: Math.min(d.y, y2), w: Math.abs(x2 - d.x), h: Math.abs(y2 - d.y) })
    }
    const up = (ev) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      const d = draw.current
      draw.current = null
      setLive(null)
      if (!d) return
      const x2 = Math.max(0, Math.min(disp.w, ev.clientX - r.left))
      const y2 = Math.max(0, Math.min(disp.h, ev.clientY - r.top))
      const w = Math.abs(x2 - d.x)
      const h = Math.abs(y2 - d.y)
      if (w < 6 || h < 6) return
      setBoxes((cur) => ({ ...cur, [pageIdx]: [...(cur[pageIdx] || []), { x: Math.min(d.x, x2), y: Math.min(d.y, y2), w, h }] }))
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const total = Object.values(boxes).reduce((a, b) => a + b.length, 0)
      if (!total) throw new Error('Draw at least one redaction box first.')
      const pdf = await openPdfJs(bytesRef.current.slice())
      const out = await pdfLib.PDFDocument.create()
      out.setProducer('ByteDoc')
      try {
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i)
          const vp = page.getViewport({ scale: 1 })
          const { canvas } = await renderPageToCanvas(pdf, i, 2.8)
          const ctx = canvas.getContext('2d')
          // display px -> high-res export canvas px, per axis (rounded sizes
          // would otherwise drift between x and y)
          const kx = canvas.width / disp.w
          const ky = canvas.height / disp.h
          for (const b of boxes[i - 1] || []) {
            ctx.fillStyle = '#000000'
            ctx.fillRect(b.x * kx, b.y * ky, b.w * kx, b.h * ky)
          }
          const img = await out.embedJpg(canvas.toDataURL('image/jpeg', 0.85))
          const p = out.addPage([vp.width, vp.height])
          p.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height })
          canvas.width = 0
          canvas.height = 0
        }
      } finally {
        await pdf.destroy()
      }
      const saved = await out.save({ useObjectStreams: false })
      const blob = new Blob([saved], { type: 'application/pdf' })
      setResult({
        blob,
        filename: file.name.replace(/\.pdf$/i, '') + '_redacted.pdf',
        inputBytes: file.size,
        outputBytes: blob.size,
        note: `${total} region${total === 1 ? '' : 's'} permanently removed, pages flattened to images, underlying text is gone.`,
      })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  const boxCount = Object.values(boxes).reduce((a, b) => a + b.length, 0)

  return (
    <ToolShell
      toolId="redact-pdf"
      files={file ? [file] : []}
      onFiles={(fs) => {
        setFile(fs[0] || null)
        setBoxes({})
        setResult(null)
        setPageIdx(0)
      }}
      onClear={() => setFile(null)}
      busy={busy}
      progressLabel="Flattening pages (burning redactions)…"
      error={error}
      result={result}
      panel={
        file && thumb && (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-3 text-center">
              <div className="text-2xl font-extrabold text-ink-900">{boxCount}</div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">redaction boxes</div>
            </div>
            <p className="text-xs leading-relaxed text-slate-500">
              Drag a rectangle over anything sensitive. On export every page is flattened to an image so the hidden
              content is permanently destroyed, not just covered.
            </p>
            <button
              type="button"
              disabled={busy || !boxCount}
              onClick={run}
              className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
            >
              <Highlighter size={17} />
              Flatten &amp; download
            </button>
            {boxCount > 0 && (
              <button type="button" onClick={() => setBoxes({})} className="w-full rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                Clear all boxes
              </button>
            )}
          </div>
        )
      }
    >
      {file && !thumb && <div className="mx-auto h-80 w-full max-w-md animate-pulse rounded-2xl bg-slate-100" />}
      {file && thumb && (
        <div className="mx-auto w-fit">
          <div className="mb-3 flex items-center justify-center gap-4">
            <button type="button" onClick={() => setPageIdx((p) => Math.max(0, p - 1))} disabled={pageIdx === 0} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40">
              ← Prev
            </button>
            <span className="text-sm font-bold text-ink-900">
              Page {pageIdx + 1} / {numPages}
            </span>
            <button type="button" onClick={() => setPageIdx((p) => Math.min(numPages - 1, p + 1))} disabled={pageIdx >= numPages - 1} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40">
              Next →
            </button>
          </div>
          <div
            ref={areaRef}
            className="relative touch-none select-none overflow-hidden rounded-xl border-2 border-blue-300 bg-white shadow-sm"
            style={{ width: disp.w, height: disp.h }}
            onPointerDown={onDown}
          >
            <img src={thumb[pageIdx].url} alt={`Page ${pageIdx + 1}`} className="absolute inset-0 h-full w-full object-contain" draggable={false} />
            {(boxes[pageIdx] || []).map((b, i) => (
              <div key={i} className="group absolute bg-black" style={{ left: b.x, top: b.y, width: b.w, height: b.h }}>
                <button
                  type="button"
                  onClick={() => setBoxes((cur) => ({ ...cur, [pageIdx]: cur[pageIdx].filter((_, j) => j !== i) }))}
                  className="absolute -right-2.5 -top-2.5 hidden h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white group-hover:flex"
                  title="Delete box"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))}
            {live && live.w > 4 && (
              <div className="pointer-events-none absolute border-2 border-dashed border-blue-500 bg-black/40" style={{ left: live.x, top: live.y, width: live.w, height: live.h }} />
            )}
          </div>
          <div className="mt-2 text-center text-xs text-slate-400">Drag on the page to draw a redaction box.</div>
        </div>
      )}
    </ToolShell>
  )
}

/* ================= Compare mode ================= */

function CompareMode() {
  const [files, setFiles] = useState([])
  const [rows, setRows] = useState(null)
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState('')
  const [error, setError] = useState(null)

  const run = async () => {
    if (files.length < 2) {
      setError(new Error('Select two PDF files (first = original, second = modified).'))
      return
    }
    setBusy(true)
    setError(null)
    setRows(null)
    try {
      setStage('Extracting text from document A…')
      const a = (await pdfToText(files[0])).join('\n').split(/\r?\n/)
      setStage('Extracting text from document B…')
      const b = (await pdfToText(files[1])).join('\n').split(/\r?\n/)
      setStage('Diffing…')
      const clean = (arr) => arr.map((l) => l.replace(/\s+/g, ' ').trim()).filter((l, i, all) => l || i < all.length - 1)
      setRows(diffLines(clean(a), clean(b)))
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
      setStage('')
    }
  }

  const cellClass = (type) =>
    type === 'del'
      ? 'bg-rose-50 text-rose-800'
      : type === 'ins'
        ? 'bg-emerald-50 text-emerald-800'
        : type === 'mod'
          ? 'bg-amber-50 text-amber-900'
          : 'text-slate-600'

  const stats = rows
    ? rows.reduce(
        (acc, r) => {
          if (r.left?.type === 'del') acc.del++
          if (r.right?.type === 'ins') acc.ins++
          if (r.left?.type === 'mod') acc.mod++
          return acc
        },
        { del: 0, ins: 0, mod: 0 }
      )
    : null

  return (
    <ToolShell
      toolId="compare-pdf"
      files={files}
      onFiles={(fs) => {
        setFiles(fs.slice(0, 2))
        setRows(null)
      }}
      onClear={() => setFiles([])}
      busy={busy}
      progressLabel={stage || 'Comparing…'}
      error={error}
      result={null}
      panel={
        files.length > 0 && (
          <div className="space-y-4">
            {files.map((f, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs">
                <span className="font-bold text-ink-900">{i === 0 ? 'A · Original' : 'B · Modified'}</span>
                <span className="truncate pl-2 text-slate-500">{f.name}</span>
              </div>
            ))}
            {files.length < 2 && <p className="text-xs text-slate-500">Add a second PDF to compare against.</p>}
            <button
              type="button"
              disabled={busy || files.length < 2}
              onClick={run}
              className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
            >
              <GitCompareArrows size={17} />
              Compare documents
            </button>
            {stats && (
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-rose-50 p-2"><div className="text-lg font-extrabold text-rose-700">{stats.del}</div><div className="text-[10px] font-bold uppercase text-rose-600">Removed</div></div>
                <div className="rounded-lg bg-amber-50 p-2"><div className="text-lg font-extrabold text-amber-700">{stats.mod}</div><div className="text-[10px] font-bold uppercase text-amber-600">Modified</div></div>
                <div className="rounded-lg bg-emerald-50 p-2"><div className="text-lg font-extrabold text-emerald-700">{stats.ins}</div><div className="text-[10px] font-bold uppercase text-emerald-600">Added</div></div>
              </div>
            )}
          </div>
        )
      }
    >
      {rows ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="grid grid-cols-2 border-b border-slate-100 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
            <div className="border-r border-slate-100 px-4 py-2.5">A · {files[0]?.name}</div>
            <div className="px-4 py-2.5">B · {files[1]?.name}</div>
          </div>
          <div className="thin-scroll max-h-[60vh] overflow-y-auto font-mono text-xs leading-relaxed">
            {rows.map((r, i) => (
              <div key={i} className="grid grid-cols-2 border-b border-slate-50">
                <div className={`min-h-6 border-r border-slate-100 px-4 py-1 whitespace-pre-wrap break-words ${r.left ? cellClass(r.left.type) : 'bg-slate-50/60'}`}>
                  {r.left?.text}
                  {r.left?.type === 'del' && <span className="ml-1 text-rose-400">[-]</span>}
                </div>
                <div className={`min-h-6 px-4 py-1 whitespace-pre-wrap break-words ${r.right ? cellClass(r.right.type) : 'bg-slate-50/60'}`}>
                  {r.right?.text}
                  {r.right?.type === 'ins' && <span className="ml-1 text-emerald-500">[+]</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        files.length > 0 && (
          <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-blue-600/10">
              <GitCompareArrows size={26} className="text-blue-600" />
            </div>
            <div className="mt-3 text-sm font-bold text-ink-900">
              {files.length === 2 ? 'Two documents loaded' : 'Waiting for the second document'}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {files.slice(0, 2).map((f) => `${f.name} (${formatBytes(f.size)})`).join(' vs ')}
            </div>
          </div>
        )
      )}
    </ToolShell>
  )
}

/* ================= Route entries ================= */

/** /redact-pdf, permanent black-box redaction. */
export function RedactTool() {
  return <RedactMode />
}

/** /compare-pdf, side-by-side text diff of two documents. */
export function CompareTool() {
  return <CompareMode />
}

