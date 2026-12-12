import { useState } from 'react'
import { Archive } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import FileCard from '../components/FileCard.jsx'
import { openPdfJs, pdfLib, renderPageToCanvas } from '../lib/pdfjs.js'
import { formatBytes, parseSizeInput } from '../lib/files.js'

const PRESETS = {
  low: { dpi: 150, quality: 0.85, label: 'Low compression, highest quality' },
  recommended: { dpi: 120, quality: 0.7, label: 'Recommended balance' },
  extreme: { dpi: 96, quality: 0.5, label: 'Extreme, smallest file' },
}

async function buildRasterPdf(bytes, dpi, quality) {
  const pdf = await openPdfJs(bytes.slice())
  const out = await pdfLib.PDFDocument.create()
  out.setProducer('ByteDoc')
  try {
    const scale = dpi / 72
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i)
      const vp = page.getViewport({ scale: 1 })
      const { canvas } = await renderPageToCanvas(pdf, i, scale)
      const dataUrl = canvas.toDataURL('image/jpeg', quality)
      const img = await out.embedJpg(dataUrl)
      const p = out.addPage([vp.width, vp.height])
      p.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height })
      canvas.width = 0
      canvas.height = 0
    }
    const saved = await out.save({ useObjectStreams: false })
    return new Blob([saved], { type: 'application/pdf' })
  } finally {
    await pdf.destroy()
    await out.dispose?.()
  }
}

export default function CompressPdf() {
  const [file, setFile] = useState(null)
  const [mode, setMode] = useState('recommended')
  const [targetText, setTargetText] = useState('500 KB')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(null)
  const [stage, setStage] = useState('')
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  const run = async () => {
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      let blob = null
      if (mode === 'target') {
        const target = parseSizeInput(targetText)
        if (!target) throw new Error('Enter a valid target size, e.g. 200 KB or 1 MB')
        if (target >= file.size) {
          throw new Error(`Target (${formatBytes(target)}) is already larger than the file (${formatBytes(file.size)}).`)
        }
        const grid = [
          [150, 0.8],
          [130, 0.72],
          [110, 0.65],
          [96, 0.58],
          [84, 0.5],
          [72, 0.42],
          [64, 0.35],
          [56, 0.28],
          [48, 0.22],
        ]
        let best = null
        for (let g = 0; g < grid.length; g++) {
          const [dpi, quality] = grid[g]
          setStage(`Trying ${dpi} DPI · quality ${Math.round(quality * 100)}%…`)
          setProgress(g / grid.length)
          const candidate = await buildRasterPdf(bytes, dpi, quality)
          if (candidate.size <= target) {
            best = { blob: candidate, dpi, quality }
            break
          }
          if (!best || candidate.size < best.blob.size) best = { blob: candidate, dpi, quality }
        }
        const note =
          best.blob.size <= target
            ? `Target reached at ${best.dpi} DPI (JPEG raster).`
            : `Could not reach ${formatBytes(target)} while keeping pages readable, this is the smallest safe result.`
        blob = best.blob
        setResult({ blob, filename: file.name.replace(/\.pdf$/i, '') + '_compressed.pdf', inputBytes: file.size, outputBytes: blob.size, note })
      } else {
        const preset = PRESETS[mode]
        setStage(`Re-encoding pages at ${preset.dpi} DPI…`)
        setProgress(0.1)
        blob = await buildRasterPdf(bytes, preset.dpi, preset.quality)
        if (blob.size >= file.size) {
          blob = new Blob([bytes], { type: 'application/pdf' })
          setResult({
            blob,
            filename: file.name,
            inputBytes: file.size,
            outputBytes: blob.size,
            note: 'This PDF is already efficiently built, the original is returned unchanged.',
          })
        } else {
          setResult({
            blob,
            filename: file.name.replace(/\.pdf$/i, '') + '_compressed.pdf',
            inputBytes: file.size,
            outputBytes: blob.size,
            note: `Rasterized at ${preset.dpi} DPI, text becomes image, so it is no longer selectable.`,
          })
        }
      }
      setProgress(1)
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      toolId="compress-pdf"
      files={file ? [file] : []}
      onFiles={(fs) => {
        setFile(fs[0] || null)
        setResult(null)
      }}
      onClear={() => setFile(null)}
      busy={busy}
      progress={progress}
      progressLabel={stage || 'Compressing PDF…'}
      error={error}
      result={result}
      panelTitle="Compress PDF options"
      cta={{
        label: 'Compress PDF',
        onClick: run,
        hint: mode === 'target' ? `Iterates DPI × quality until the file fits ${targetText}` : 'Re-encodes every page as a JPEG raster',
      }}
      panel={
        file && (
          <div className="space-y-4">
            <div className="text-xs text-slate-500">
              Loaded: <span className="font-bold text-ink-900">{file.name}</span> ({formatBytes(file.size)})
            </div>
            <fieldset className="space-y-2">
              {[
                { id: 'low', label: 'Low compression', hint: PRESETS.low.label },
                { id: 'recommended', label: 'Recommended', hint: PRESETS.recommended.label },
                { id: 'extreme', label: 'Extreme compression', hint: PRESETS.extreme.label },
                { id: 'target', label: 'Target size', hint: 'Hit an exact maximum in KB or MB' },
              ].map((opt) => (
                <label
                  key={opt.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                    mode === opt.id ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <input type="radio" name="cmode" className="mt-0.5 h-4 w-4 accent-blue-600" checked={mode === opt.id} onChange={() => setMode(opt.id)} />
                  <span>
                    <span className="block text-sm font-bold text-ink-900">{opt.label}</span>
                    <span className="block text-xs text-slate-500">{opt.hint}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            {mode === 'target' && (
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Maximum file size</label>
                <input
                  type="text"
                  value={targetText}
                  onChange={(e) => setTargetText(e.target.value)}
                  placeholder="e.g. 200 KB or 1 MB"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
            )}
          </div>
        )
      }
    >
      {file && (
        <div className="flex flex-wrap items-center justify-center gap-6">
          <FileCard
            label={file.name}
            info={formatBytes(file.size)}
            glyph={
              <div className="flex h-[150px] w-[110px] flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-slate-300 bg-white shadow-sm">
                <Archive size={30} className="text-blue-600" />
                <span className="px-1 text-[10px] font-bold text-slate-500">PDF</span>
              </div>
            }
          />
        </div>
      )}
    </ToolShell>
  )
}
