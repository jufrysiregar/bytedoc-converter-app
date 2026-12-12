import { useState } from 'react'
import { Wrench } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import { openPdfJs, pdfLib, pdfBlob } from '../lib/pdfjs.js'
import { formatBytes } from '../lib/files.js'

/**
 * Repair: re-parse the PDF with tolerant options and re-serialize it.
 * Fallback: locate the %PDF header / %%EOF trailer inside a mangled byte
 * stream, slice it out and re-parse that.
 */
async function repair(bytes) {
  const attempts = []
  // 1) straight pdf-lib with lenient parse + reflow
  try {
    const doc = await pdfLib.PDFDocument.load(bytes, {
      ignoreEncryption: true,
      updateMetadata: false,
      throwOnInvalidObject: false,
    })
    const blob = await pdfBlob(doc)
    return { blob, how: 'Re-parsed and re-serialized the document structure (clean XRef + trailer).' }
  } catch (e) {
    attempts.push(`pdf-lib: ${e.message}`)
  }
  // 2) slice between %PDF- header and last %%EOF, then retry
  let start = -1
  for (let i = 0; i < Math.min(bytes.length - 5, 4096); i++) {
    if (bytes[i] === 0x25 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x44 && bytes[i + 3] === 0x46 && bytes[i + 4] === 0x2d) {
      start = i
      break
    }
  }
  if (start >= 0) {
    const text = new TextDecoder('latin1').decode(bytes)
    const end = text.lastIndexOf('%%EOF')
    const sliced = bytes.subarray(start, end > 0 ? end + 5 : bytes.length)
    try {
      const doc = await pdfLib.PDFDocument.load(sliced, { ignoreEncryption: true, throwOnInvalidObject: false, updateMetadata: false })
      const blob = await pdfBlob(doc)
      return { blob, how: 'Trimmed garbage before the %PDF header / after the %%EOF trailer, then re-serialized.' }
    } catch (e) {
      attempts.push(`sliced: ${e.message}`)
    }
    // 3) pdf.js can sometimes parse what pdf-lib cannot
    try {
      const pdf = await openPdfJs(sliced.slice(), { isEvalSupported: false })
      const numPages = pdf.numPages
      await pdf.destroy()
      const doc = await pdfLib.PDFDocument.load(sliced, { ignoreEncryption: true, throwOnInvalidObject: false })
      const blob = await pdfBlob(doc)
      return { blob, how: `pdf.js verified ${numPages} readable pages; document re-serialized.` }
    } catch (e) {
      attempts.push(`pdfjs: ${e.message}`)
    }
  }
  throw new Error(`Could not recover this PDF. Details: ${attempts.join(' | ')}`)
}

export default function RepairPdf() {
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const { blob, how } = await repair(bytes)
      setResult({ blob, filename: file.name.replace(/\.pdf$/i, '') + '_repaired.pdf', inputBytes: file.size, outputBytes: blob.size, note: how })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      toolId="repair-pdf"
      files={file ? [file] : []}
      onFiles={(fs) => {
        setFile(fs[0] || null)
        setResult(null)
      }}
      onClear={() => setFile(null)}
      busy={busy}
      progressLabel="Rebuilding PDF structure…"
      error={error}
      result={result}
      panel={
        file && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-500">
              ByteDoc re-parses the internal object table (header, XRef, trailer) and writes the document from
              scratch. This fixes minor header corruption, stray bytes and broken cross-reference offsets. Heavily
              damaged files may still be unrecoverable.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={run}
              className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
            >
              <Wrench size={17} />
              Repair PDF
            </button>
          </div>
        )
      }
    >
      {file && (
        <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-blue-600/10">
            <Wrench size={26} className="text-blue-600" />
          </div>
          <div className="mt-3 truncate text-sm font-bold text-ink-900">{file.name}</div>
          <div className="mt-1 text-xs text-slate-500">{formatBytes(file.size)}</div>
        </div>
      )}
    </ToolShell>
  )
}
