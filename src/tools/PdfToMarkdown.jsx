import { useState } from 'react'
import { Check, Copy, Download, FileText } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import { getTextItemsPerPage, openPdfJs } from '../lib/pdfjs.js'
import { downloadBlob } from '../lib/files.js'

/** Rebuild a markdown document from positioned text items of one page. */
export function pageItemsToMarkdown(items) {
  if (!items.length) return ''
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x)
  // cluster into visual lines by y proximity
  const lines = []
  for (const it of sorted) {
    if (!String(it.str).trim()) continue
    const last = lines[lines.length - 1]
    if (last && Math.abs(last.y - it.y) <= Math.max(3, last.fontSize * 0.45)) {
      last.parts.push(it)
      if (it.fontSize > last.fontSize) last.fontSize = it.fontSize
    } else {
      lines.push({ y: it.y, fontSize: it.fontSize, parts: [it] })
    }
  }
  const sizes = lines.map((l) => l.fontSize).filter((s) => s > 0).sort((a, b) => a - b)
  const body = sizes.length ? sizes[Math.floor(sizes.length * 0.7)] || sizes[sizes.length - 1] : 12

  const out = []
  for (const line of lines) {
    line.parts.sort((a, b) => a.x - b.x)
    const text = line.parts
      .map((p) => p.str)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (!text) continue
    const ratio = line.fontSize / body
    if (ratio >= 1.8) out.push(`# ${text}`)
    else if (ratio >= 1.4) out.push(`## ${text}`)
    else if (ratio >= 1.15) out.push(`### ${text}`)
    else if (/^([•▪●◦·‣⁃]|\d+[.)])\s/.test(text)) out.push(`- ${text.replace(/^([•▪●◦·‣⁃]|\d+[.)])\s*/, '')}`)
    else out.push(text)
  }
  return out.join('\n')
}

export default function PdfToMarkdown() {
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(null)
  const [stage, setStage] = useState('')
  const [error, setError] = useState(null)
  const [md, setMd] = useState(null)
  const [copied, setCopied] = useState(false)

  const run = async () => {
    setBusy(true)
    setError(null)
    setMd(null)
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const pdf = await openPdfJs(bytes)
      let doc = `# ${file.name.replace(/\.pdf$/i, '')}\n\n`
      try {
        const pages = await getTextItemsPerPage(pdf)
        for (let i = 1; i <= pdf.numPages; i++) {
          setStage(`Structuring page ${i} of ${pdf.numPages}…`)
          setProgress(i / pdf.numPages)
          const mdPage = pageItemsToMarkdown(pages[i - 1])
          doc += mdPage + (i < pdf.numPages ? '\n\n---\n\n' : '')
        }
      } finally {
        await pdf.destroy()
      }
      setMd(doc.trim() + '\n')
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(md)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setError(new Error('Clipboard blocked, use the download button.'))
    }
  }

  return (
    <ToolShell
      toolId="pdf-to-markdown"
      files={file ? [file] : []}
      onFiles={(fs) => {
        setFile(fs[0] || null)
        setMd(null)
      }}
      onClear={() => {
        setFile(null)
        setMd(null)
      }}
      busy={busy}
      progress={progress}
      progressLabel={stage || 'Extracting structure…'}
      error={error}
      result={null}
      panel={
        file && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-500">
              Headings are inferred from font sizes, bullets from list glyphs, and pages are separated by
              <code className="mx-1 rounded bg-slate-100 px-1">---</code> rules.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={run}
              className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
            >
              <FileText size={17} />
              Convert to Markdown
            </button>
          </div>
        )
      }
    >
      {md != null ? (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <span className="text-sm font-bold text-ink-900">Markdown output</span>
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
                onClick={() => downloadBlob(new Blob([md], { type: 'text/markdown' }), file.name.replace(/\.pdf$/i, '') + '.md')}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
              >
                <Download size={13} />
                .md
              </button>
            </div>
          </div>
          <textarea
            readOnly
            value={md}
            rows={24}
            className="thin-scroll w-full resize-y rounded-b-2xl bg-slate-50/50 p-5 font-mono text-xs leading-relaxed text-ink-900 focus:outline-none"
          />
        </div>
      ) : (
        file && (
          <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-blue-600/10">
              <FileText size={26} className="text-blue-600" />
            </div>
            <div className="mt-3 truncate text-sm font-bold text-ink-900">{file.name}</div>
          </div>
        )
      )}
    </ToolShell>
  )
}
