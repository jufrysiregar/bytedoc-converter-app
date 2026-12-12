import { useState } from 'react'
import { Check, Copy, Download, ScanText } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import { openPdfJs, renderPageToCanvas } from '../lib/pdfjs.js'
import { ocrImage } from '../lib/ocr.js'
import { downloadBlob, formatBytes } from '../lib/files.js'

export default function OcrPdf() {
  const [file, setFile] = useState(null)
  const [langs, setLangs] = useState('eng+ind')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(null)
  const [stage, setStage] = useState('')
  const [error, setError] = useState(null)
  const [text, setText] = useState(null)
  const [copied, setCopied] = useState(false)

  const isImage = file && file.type.startsWith('image/')

  const run = async () => {
    setBusy(true)
    setError(null)
    setText(null)
    try {
      let out = ''
      if (isImage) {
        setStage('Loading Tesseract OCR engine (first run downloads the model)…')
        setProgress(0.05)
        out = await ocrImage(file, { langs, onProgress: (s) => setStage(s) })
      } else {
        const bytes = new Uint8Array(await file.arrayBuffer())
        const pdf = await openPdfJs(bytes)
        try {
          for (let i = 1; i <= pdf.numPages; i++) {
            setStage(`OCR page ${i} of ${pdf.numPages}…`)
            setProgress((i - 1) / pdf.numPages)
            const { canvas } = await renderPageToCanvas(pdf, i, 2.6)
            out += await ocrImage(canvas, { langs, onProgress: (s, p) => i === 1 && s !== 'done' && setProgress((i - 1 + p * 0.9) / pdf.numPages) })
            out += '\n\n'
            canvas.width = 0
            canvas.height = 0
          }
        } finally {
          await pdf.destroy()
        }
      }
      setText(out.trim() || '(no readable text found)')
      setProgress(1)
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setError(new Error('Clipboard blocked by the browser, use the .txt download instead.'))
    }
  }

  return (
    <ToolShell
      toolId="ocr-pdf"
      files={file ? [file] : []}
      onFiles={(fs) => {
        setFile(fs[0] || null)
        setText(null)
      }}
      onClear={() => {
        setFile(null)
        setText(null)
      }}
      busy={busy}
      progress={progress}
      progressLabel={stage || 'Recognizing text…'}
      error={error}
      result={null}
      panel={
        file && (
          <div className="space-y-4">
            <div className="text-xs text-slate-500">
              <span className="font-bold text-ink-900">{file.name}</span> · {formatBytes(file.size)} ·{' '}
              {isImage ? 'image' : 'PDF'}
            </div>
            <fieldset className="space-y-2">
              {[
                { id: 'eng+ind', label: 'English + Indonesian' },
                { id: 'eng', label: 'English only' },
                { id: 'ind', label: 'Indonesian only' },
              ].map((opt) => (
                <label
                  key={opt.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm font-semibold transition-colors ${
                    langs === opt.id ? 'border-blue-500 bg-blue-50/50 text-ink-900' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <input type="radio" name="ocr-lang" className="h-4 w-4 accent-blue-600" checked={langs === opt.id} onChange={() => setLangs(opt.id)} />
                  {opt.label}
                </label>
              ))}
            </fieldset>
            <button
              type="button"
              disabled={busy}
              onClick={run}
              className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
            >
              <ScanText size={17} />
              Extract text (OCR)
            </button>
            <p className="text-[11px] leading-relaxed text-slate-400">
              The Tesseract engine and language data load from CDN on first use, the page stays fully client-side
              after that.
            </p>
          </div>
        )
      }
    >
      {text != null ? (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <span className="text-sm font-bold text-ink-900">Recognized text</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={copy}
                className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => downloadBlob(new Blob([text], { type: 'text/plain' }), (file.name || 'ocr').replace(/\.[^.]+$/, '') + '.txt')}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
              >
                <Download size={13} />
                .txt
              </button>
            </div>
          </div>
          <textarea
            readOnly
            value={text}
            rows={22}
            className="thin-scroll w-full resize-y rounded-b-2xl bg-slate-50/50 p-5 font-mono text-sm leading-relaxed text-ink-900 focus:outline-none"
          />
        </div>
      ) : (
        file && (
          <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-blue-600/10">
              <ScanText size={26} className="text-blue-600" />
            </div>
            <div className="mt-3 truncate text-sm font-bold text-ink-900">{file.name}</div>
            <div className="mt-1 text-xs text-slate-500">Scanned pages and images are recognized word by word.</div>
          </div>
        )
      )}
    </ToolShell>
  )
}
