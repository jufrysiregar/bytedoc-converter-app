import { useState } from 'react'
import { Droplets } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import { StandardFonts, pdfLib, pdfBlob } from '../lib/pdfjs.js'
import { baseName } from '../lib/files.js'
import { usePdfFile } from '../lib/hooks.js'

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return pdfLib.rgb(0.86, 0.08, 0.24)
  const n = parseInt(m[1], 16)
  return pdfLib.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

export default function WatermarkPdf() {
  const [file, setFile] = useState(null)
  const { pdfDoc, thumbs, loading } = usePdfFile(file)
  const [text, setText] = useState('CONFIDENTIAL')
  const [fontSize, setFontSize] = useState(48)
  const [color, setColor] = useState('#dc2626')
  const [opacity, setOpacity] = useState(25)
  const [angle, setAngle] = useState(45)
  const [placement, setPlacement] = useState('diagonal')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  const run = async () => {
    if (!text.trim()) {
      setError(new Error('Enter the watermark text first.'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
      const rgb = hexToRgb(color)
      const alpha = opacity / 100
      const pages = pdfDoc.getPages()
      pages.forEach((page) => {
        const { width: pw, height: ph } = page.getSize()
        const { width: tw } = font.widthOfTextAtSize(text, fontSize)
        const th = font.heightAtSize(fontSize)
        if (placement === 'diagonal') {
          page.drawText(text, {
            x: pw / 2 - (tw / 2) * Math.cos((angle * Math.PI) / 180),
            y: ph / 2 - (tw / 2) * Math.sin((angle * Math.PI) / 180),
            size: fontSize,
            font,
            color: rgb,
            opacity: alpha,
            rotate: pdfLib.degrees(angle),
          })
        } else {
          const stepX = tw + 60
          const stepY = th + 90
          for (let y = stepY / 2; y < ph + stepY; y += stepY) {
            for (let x = 0; x < pw + stepX; x += stepX) {
              page.drawText(text, {
                x: x - (tw / 2) * Math.cos((angle * Math.PI) / 180) + (y % (stepY * 2) === 0 ? 0 : stepX / 2),
                y: y - (tw / 2) * Math.sin((angle * Math.PI) / 180),
                size: Math.min(fontSize, 28),
                font,
                color: rgb,
                opacity: alpha,
                rotate: pdfLib.degrees(angle),
              })
            }
          }
        }
      })
      const blob = await pdfBlob(pdfDoc)
      setResult({
        blob,
        filename: `${baseName(file.name)}_watermarked.pdf`,
        inputBytes: file.size,
        outputBytes: blob.size,
        note: `Watermark stamped on ${pages.length} pages (${placement}).`,
      })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      toolId="watermark-pdf"
      files={file ? [file] : []}
      onFiles={(fs) => {
        setFile(fs[0] || null)
        setResult(null)
      }}
      onClear={() => setFile(null)}
      busy={busy || loading}
      progressLabel="Stamping watermark…"
      error={error}
      result={result}
      panel={
        file && pdfDoc && (
          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Watermark text</label>
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Font size</label>
                <input type="number" min={8} max={160} value={fontSize} onChange={(e) => setFontSize(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Color</label>
                <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="mt-1.5 h-[38px] w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-1" />
              </div>
            </div>
            <div>
              <label className="flex justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
                Opacity <span className="text-blue-600">{opacity}%</span>
              </label>
              <input type="range" min={10} max={100} value={opacity} onChange={(e) => setOpacity(+e.target.value)} className="mt-2" />
            </div>
            <div>
              <label className="flex justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
                Rotation <span className="text-blue-600">{angle}°</span>
              </label>
              <input type="range" min={0} max={90} value={angle} onChange={(e) => setAngle(+e.target.value)} className="mt-2" />
            </div>
            <div>
              <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Placement</div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'diagonal', label: 'Diagonal center' },
                  { id: 'tiled', label: 'Tiled' },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlacement(p.id)}
                    className={`rounded-lg border px-3 py-2.5 text-sm font-semibold transition-colors ${
                      placement === p.id ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={run}
              className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
            >
              <Droplets size={17} />
              Add watermark
            </button>
          </div>
        )
      }
    >
      {file && thumbs.length > 0 && (
        <div className="relative mx-auto w-full max-w-md">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
            <img src={thumbs[0].url} alt="Page 1 preview" className="w-full" />
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
              style={{ color, opacity: opacity / 100, transform: `rotate(-${angle}deg)` }}
            >
              <span
                className="whitespace-nowrap font-black"
                style={{ fontSize: Math.min(fontSize, 64) * 0.55, transform: placement === 'tiled' ? 'scale(0.6)' : undefined }}
              >
                {placement === 'tiled' ? `${text}   ${text}` : text}
              </span>
            </div>
          </div>
          <div className="mt-2 text-center text-xs text-slate-400">Live preview on page 1</div>
        </div>
      )}
    </ToolShell>
  )
}
