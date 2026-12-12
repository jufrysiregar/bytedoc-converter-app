import { useState } from 'react'
import { Info } from 'lucide-react'
import { unlockInPlace } from 'pdf-lib-encrypt'
import { decryptPDF, isEncrypted } from '@pdfsmaller/pdf-decrypt'
import ToolShell from '../components/ToolShell.jsx'
import PdfCardGrid from '../components/PdfCardGrid.jsx'
import { loadPdfLib, pdfBlob } from '../lib/pdfjs.js'
import { usePdfMetaList } from '../lib/hooks.js'
import { useT } from '../lib/i18n.js'

export default function UnlockPdf() {
  const { lang } = useT()
  const [files, setFiles] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const file = files[0]
  const meta = usePdfMetaList(files)

  const run = async () => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const info = await isEncrypted(bytes)
      let blob
      let note

      if (!info.encrypted) {
        blob = new Blob([bytes], { type: 'application/pdf' })
        note = lang === 'id'
          ? 'PDF ini sudah bisa dibuka tanpa password.'
          : 'This PDF already opens without a password.'
      } else {
        try {
          const doc = await loadPdfLib(bytes, { ignoreEncryption: true })
          const unlocked = await unlockInPlace(doc, '')
          if (!unlocked) throw new Error('The PDF encryption could not be removed automatically.')
          blob = await pdfBlob(doc)
        } catch {
          try {
            const decrypted = await decryptPDF(bytes, '')
            blob = new Blob([decrypted], { type: 'application/pdf' })
          } catch {
            throw new Error(lang === 'id'
              ? 'PDF ini meminta password untuk dibuka. ByteDoc belum bisa membuka file ini otomatis.'
              : 'This PDF requires an opening password. ByteDoc cannot unlock it automatically.')
          }
        }
        note = lang === 'id'
          ? 'Proteksi sudah dihapus. Hasilnya tetap PDF dan bisa dibuka tanpa password.'
          : 'The protection has been removed. The result stays a PDF and opens without a password.'
      }

      setResult({
        blob,
        filename: file.name.replace(/\.pdf$/i, '') + '_unlocked.pdf',
        inputBytes: file.size,
        outputBytes: blob.size,
        note,
      })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      toolId="unlock-pdf"
      files={files}
      onFiles={(fs) => {
        setFiles(fs.slice(0, 1))
        setResult(null)
        setError(null)
      }}
      onClear={() => { setFiles([]); setResult(null); setError(null) }}
      busy={busy}
      progressLabel={lang === 'id' ? 'Membuka kunci PDF...' : 'Unlocking your PDF...'}
      error={error}
      result={result}
      panel={file && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-4 text-sm text-slate-800">
          <div className="flex items-center gap-3">
            <Info size={21} className="shrink-0 text-sky-600" aria-hidden="true" />
            <span>{lang === 'id' ? 'Tinggal tekan tombol Buka Kunci PDF.' : 'Just press the unlock button.'}</span>
          </div>
        </div>
      )}
      cta={{
        label: lang === 'id' ? 'Buka Kunci PDF' : 'Unlock PDF',
        onClick: run,
        disabled: !file,
      }}
    >
      {files.length > 0 && <PdfCardGrid files={files} meta={meta} onRemove={() => { setFiles([]); setResult(null); setError(null) }} />}
    </ToolShell>
  )
}
