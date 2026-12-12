import { useState } from 'react'
import { Code2 } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import { renderHtmlToPdf } from '../lib/htmlRender.js'

export default function HtmlToPdf() {
  const [code, setCode] = useState(DEFAULT_SAMPLE)
  const [pageSize, setPageSize] = useState('a4')
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState('')
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  const loadFile = async (fs) => {
    const f = fs[0]
    if (!f) return
    setCode(await f.text())
    setResult(null)
  }

  const run = async () => {
    if (!code.trim()) {
      setError(new Error('Paste some HTML first.'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      const blob = await renderHtmlToPdf(
        `<div style="font-family: 'Segoe UI', Arial, sans-serif; color:#111827; font-size:12pt; line-height:1.5;">${code}</div>`,
        {
          css: `
            table { border-collapse: collapse; }
            td, th { border: 1px solid #cbd5e1; padding: 4px 6px; }
            img { max-width: 100%; }
            h1,h2,h3 { color: #0f172a; }
          `,
          widthPx: 760,
          margin: [10, 10, 12, 10],
          format: pageSize,
          orientation: 'portrait',
          pagebreak: { mode: ['css', 'legacy'] },
          onStage: setStage,
        }
      )
      setResult({ blob, filename: 'bytedoc-html.pdf', outputBytes: blob.size, note: 'HTML rendered to PDF via in-browser canvas capture.' })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      toolId="html-to-pdf"
      busy={busy}
      progressLabel={stage || 'Converting…'}
      error={error}
      result={result}
      panel={
        <div className="space-y-4">
          <div>
            <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">Page size</div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'a4', label: 'A4' },
                { id: 'letter', label: 'Letter' },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPageSize(p.id)}
                  className={`rounded-lg border px-3 py-2.5 text-sm font-bold transition-colors ${
                    pageSize === p.id ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:border-blue-400 hover:text-blue-600">
            Load a .html file
            <input type="file" accept=".html,.htm" className="hidden" onChange={(e) => loadFile(Array.from(e.target.files || []))} />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={run}
            className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
          >
            <Code2 size={17} />
            Export to PDF
          </button>
        </div>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-sm font-bold text-ink-900">HTML source</div>
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            className="thin-scroll h-[52vh] w-full resize-none bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-200 focus:outline-none"
          />
        </div>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-sm font-bold text-ink-900">Live preview</div>
          <div
            className="thin-scroll h-[52vh] overflow-y-auto bg-white p-5 text-sm [&_table]:w-full [&_td]:border [&_td]:border-slate-300 [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-100 [&_th]:px-2 [&_th]:py-1"
            dangerouslySetInnerHTML={{ __html: code }}
          />
        </div>
      </div>
    </ToolShell>
  )
}

const DEFAULT_SAMPLE = `<h1>Invoice #2026-001</h1>
<p>Prepared with <b>ByteDoc</b>, this HTML is rendered to PDF inside your browser.</p>
<table>
  <tr><th>Item</th><th>Qty</th><th>Price</th></tr>
  <tr><td>Widget</td><td>3</td><td>10.000</td></tr>
  <tr><td>Gadget</td><td>1</td><td>25.500</td></tr>
</table>`
