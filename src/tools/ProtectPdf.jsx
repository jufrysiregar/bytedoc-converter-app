import { useState } from 'react'
import { lock } from 'pdf-lib-encrypt'
import ToolShell from '../components/ToolShell.jsx'
import PdfCardGrid from '../components/PdfCardGrid.jsx'
import { formatBytes } from '../lib/files.js'
import { usePdfMetaList } from '../lib/hooks.js'
import { useT } from '../lib/i18n.js'

export default function ProtectPdf() {
  const { lang } = useT()
  const [files, setFiles] = useState([])
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const file = files[0]
  const meta = usePdfMetaList(files)

  const run = async () => {
    setError(null)
    if (pw.length < 6) return setError(new Error(lang === 'id' ? 'Gunakan password minimal 6 karakter.' : 'Use at least 6 characters for the password.'))
    if (pw !== pw2) return setError(new Error(lang === 'id' ? 'Kedua password tidak cocok.' : 'The two passwords do not match.'))
    setBusy(true)
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const encrypted = await lock(bytes, pw)
      const blob = new Blob([encrypted], { type: 'application/pdf' })
      setResult({
        blob,
        filename: file.name.replace(/\.pdf$/i, '') + '_protected.pdf',
        inputBytes: file.size,
        outputBytes: blob.size,
        note: lang === 'id'
          ? 'File tetap berformat PDF dan akan meminta password ini saat dibuka. Simpan password karena tidak bisa dipulihkan.'
          : 'The file stays in PDF format and will ask for this password when opened. Keep it safe because it cannot be recovered.',
      })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      toolId="protect-pdf"
      files={files}
      onFiles={(fs) => {
        setFiles(fs.slice(0, 1))
        setResult(null)
        setError(null)
      }}
      onClear={() => { setFiles([]); setPw(''); setPw2(''); setResult(null); setError(null) }}
      busy={busy}
      progressLabel={lang === 'id' ? 'Mengunci PDF...' : 'Encrypting document...'}
      error={error}
      result={result}
      panel={
        file && (
          <div className="space-y-4">
            <div className="text-xs text-slate-500">
              <span className="font-bold text-ink-900">{file.name}</span> · {formatBytes(file.size)}
            </div>
            <div>
              <label htmlFor="protect-pdf-password" className="text-xs font-bold uppercase tracking-wider text-slate-500">{lang === 'id' ? 'Buat password' : 'Create password'}</label>
              <input id="protect-pdf-password" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" minLength={6} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100" />
            </div>
            <div>
              <label htmlFor="protect-pdf-password-confirm" className="text-xs font-bold uppercase tracking-wider text-slate-500">{lang === 'id' ? 'Ulangi password' : 'Repeat password'}</label>
              <input id="protect-pdf-password-confirm" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" minLength={6} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100" />
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              {lang === 'id'
                ? 'Enkripsi dilakukan langsung di browser. Password tidak dikirim ke server.'
                : 'Encryption runs in this browser. Your password is never sent to a server.'}
            </p>
          </div>
        )
      }
      cta={{
        label: lang === 'id' ? 'Kunci PDF' : 'Protect PDF',
        onClick: run,
        disabled: !file || pw.length < 6 || pw !== pw2,
      }}
    >
      {files.length > 0 && <PdfCardGrid files={files} meta={meta} onRemove={() => { setFiles([]); setPw(''); setPw2(''); setResult(null) }} />}
    </ToolShell>
  )
}
