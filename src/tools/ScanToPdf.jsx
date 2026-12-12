import { useEffect, useRef, useState } from 'react'
import { Camera, Check, VideoOff } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import FileCard from '../components/FileCard.jsx'
import { PDFDocument, pdfBlob } from '../lib/pdfjs.js'
import { applyScanFilter } from '../lib/image.js'

export default function ScanToPdf() {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [cameraOn, setCameraOn] = useState(false)
  const [cameraError, setCameraError] = useState(null)
  const [filter, setFilter] = useState('enhance')
  const [shots, setShots] = useState([]) // { url, rotation }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const startCamera = async () => {
    setCameraError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setCameraOn(true)
    } catch (e) {
      setCameraError(e)
    }
  }

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setCameraOn(false)
  }

  const capture = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0)
    applyScanFilter(ctx, canvas.width, canvas.height, filter)
    setShots((cur) => [...cur, { url: canvas.toDataURL('image/jpeg', 0.92) }])
  }

  const buildPdf = async () => {
    setBusy(true)
    setError(null)
    try {
      const out = await PDFDocument.create()
      out.setProducer('ByteDoc')
      for (const shot of shots) {
        const img = await out.embedJpg(shot.url)
        const page = out.addPage([img.width, img.height])
        page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height })
      }
      const blob = await pdfBlob(out)
      setResult({
        blob,
        filename: 'bytedoc-scan.pdf',
        inputBytes: null,
        outputBytes: blob.size,
        note: `${shots.length} scanned page${shots.length === 1 ? '' : 's'} compiled into one PDF.`,
      })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      toolId="scan-to-pdf"
      busy={busy}
      progressLabel="Compiling PDF…"
      error={error || (!cameraOn && cameraError ? cameraError : null)}
      result={result}
      panel={
        <div className="space-y-4">
          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Scan filter</div>
            <div className="space-y-2">
              {[
                { id: 'none', label: 'Original (no filter)' },
                { id: 'enhance', label: 'Document enhance (grayscale + contrast)' },
                { id: 'bw', label: 'Black & white threshold' },
              ].map((opt) => (
                <label
                  key={opt.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm font-semibold transition-colors ${
                    filter === opt.id ? 'border-blue-500 bg-blue-50/50 text-ink-900' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <input type="radio" name="scan-filter" className="h-4 w-4 accent-blue-600" checked={filter === opt.id} onChange={() => setFilter(opt.id)} />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-center text-sm font-bold text-ink-900">{shots.length} capture{shots.length === 1 ? '' : 's'}</div>
          {!cameraOn ? (
            <button
              type="button"
              onClick={startCamera}
              className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
            >
              <Camera size={17} />
              Start camera
            </button>
          ) : (
            <button
              type="button"
              onClick={capture}
              className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
            >
              <Camera size={17} />
              Capture page
            </button>
          )}
          {shots.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={buildPdf}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-blue-600 px-6 py-3 text-sm font-bold text-blue-600 hover:bg-blue-50 disabled:opacity-50"
            >
              <Check size={17} />
              Compile {shots.length} page{shots.length === 1 ? '' : 's'} to PDF
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Camera / preview area */}
        <div className="relative mx-auto aspect-video w-full max-w-3xl overflow-hidden rounded-2xl bg-ink-900">
          {cameraOn ? (
            <video ref={videoRef} playsInline muted className="h-full w-full object-contain" />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-slate-400">
              <VideoOff size={36} />
              <p className="text-sm">Camera is off. Start the camera to scan a document.</p>
              <button
                type="button"
                onClick={startCamera}
                className="mt-1 rounded-lg btn-brand px-6 py-2.5 text-sm font-bold"
              >
                Start camera
              </button>
            </div>
          )}
          {cameraOn && (
            <button
              type="button"
              onClick={stopCamera}
              className="absolute right-3 top-3 rounded-full bg-ink-900/70 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-600"
            >
              Stop
            </button>
          )}
        </div>

        {/* Captured strip */}
        {shots.length > 0 && (
          <div>
            <div className="mb-2 text-sm font-bold text-ink-900">Captured pages</div>
            <div className="flex flex-wrap items-center justify-center gap-6">
              {shots.map((s, i) => (
                <FileCard
                  key={i}
                  url={s.url}
                  label={`Capture ${i + 1}`}
                  onRemove={() => setShots((cur) => cur.filter((_, j) => j !== i))}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </ToolShell>
  )
}
