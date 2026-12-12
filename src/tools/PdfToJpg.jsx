import { useState } from 'react'
import JSZip from 'jszip'
import { ImageIcon } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import FileCard from '../components/FileCard.jsx'
import { openPdfJs, renderPageToCanvas } from '../lib/pdfjs.js'
import { baseName, canvasToBlob, formatBytes } from '../lib/files.js'
import { usePdfFile } from '../lib/hooks.js'

export default function PdfToJpg() {
  const [file, setFile] = useState(null)
  const { thumbs, loading } = usePdfFile(file)
  const [dpi, setDpi] = useState(150)
  const [format, setFormat] = useState('jpeg')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState(null)
  const [images, setImages] = useState(null) // [{ blob, name }]

  const run = async () => {
    setBusy(true)
    setError(null)
    setImages((cur) => {
      cur?.forEach((i) => URL.revokeObjectURL(i.url))
      return null
    })
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const pdf = await openPdfJs(bytes)
      const out = []
      try {
        const scale = dpi / 72
        for (let i = 1; i <= pdf.numPages; i++) {
          setProgress(i / pdf.numPages)
          const { canvas } = await renderPageToCanvas(pdf, i, scale)
          const blob = await canvasToBlob(canvas, format === 'jpeg' ? 'image/jpeg' : 'image/png', 0.92)
          out.push({ blob, url: URL.createObjectURL(blob), name: `${baseName(file.name)}_page_${i}.${format}` })
          canvas.width = 0
          canvas.height = 0
        }
      } finally {
        await pdf.destroy()
      }
      setImages(out)
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  const downloadOne = (img) => {
    const url = URL.createObjectURL(img.blob)
    const a = document.createElement('a')
    a.href = url
    a.download = img.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  const downloadAll = async () => {
    if (images.length === 1) return downloadOne(images[0])
    const zip = new JSZip()
    images.forEach((img) => zip.file(img.name, img.blob))
    const blob = await zip.generateAsync({ type: 'blob' })
    downloadOne({ blob, name: `${baseName(file.name)}_images.zip` })
  }

  return (
    <ToolShell
      toolId="pdf-to-jpg"
      files={file ? [file] : []}
      onFiles={(fs) => {
        setImages((cur) => {
          cur?.forEach((i) => URL.revokeObjectURL(i.url))
          return null
        })
        setFile(fs[0] || null)
      }}
      onClear={() => {
        setImages((cur) => {
          cur?.forEach((i) => URL.revokeObjectURL(i.url))
          return null
        })
        setFile(null)
      }}
      busy={busy || loading}
      progress={progress}
      progressLabel={`Rendering pages at ${dpi} DPI…`}
      error={error}
      result={
        images
          ? {
              blob: null,
              filename: images.length === 1 ? images[0].name : `${images.length} images (ZIP)`,
              inputBytes: file.size,
              outputBytes: images.reduce((a, i) => a + i.blob.size, 0),
              note: `${images.length} page${images.length === 1 ? '' : 's'} exported as ${format.toUpperCase()}.`,
              onDownload: downloadAll,
            }
          : null
      }
      panel={
        file && (
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Resolution</div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { dpi: 150, label: '150 DPI', hint: 'Standard' },
                  { dpi: 300, label: '300 DPI', hint: 'High quality' },
                ].map((o) => (
                  <button
                    key={o.dpi}
                    type="button"
                    onClick={() => setDpi(o.dpi)}
                    className={`rounded-lg border px-3 py-2.5 text-center transition-colors ${
                      dpi === o.dpi ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <span className="block text-sm font-bold">{o.label}</span>
                    <span className="block text-[11px] opacity-70">{o.hint}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Format</div>
              <div className="grid grid-cols-2 gap-2">
                {['jpeg', 'png'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormat(f)}
                    className={`rounded-lg border px-3 py-2.5 text-sm font-bold uppercase transition-colors ${
                      format === f ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {f === 'jpeg' ? 'JPG' : 'PNG'}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              disabled={busy || loading}
              onClick={run}
              className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
            >
              <ImageIcon size={17} />
              Convert to {format === 'jpeg' ? 'JPG' : 'PNG'}
            </button>
          </div>
        )
      }
    >
      {images ? (
        <div className="flex flex-wrap items-center justify-center gap-6">
          {images.map((img, i) => (
            <FileCard key={i} url={img.url} label={img.name} info={formatBytes(img.blob.size)} onDownload={() => downloadOne(img)} />
          ))}
        </div>
      ) : (
        file &&
        thumbs.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-6">
            {thumbs.map((t, i) => (
              <FileCard key={i} url={t.url} label={`Page ${i + 1}`} footer={`page ${i + 1} of ${thumbs.length}`} />
            ))}
          </div>
        )
      )}
    </ToolShell>
  )
}
