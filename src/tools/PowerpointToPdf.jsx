import { useState } from 'react'
import ToolShell from '../components/ToolShell.jsx'
import DocumentFileCards from '../components/DocumentFileCards.jsx'
import { parsePptx } from '../lib/pptxParse.js'
import { slidesToPdf } from '../lib/pptxToPdf.js'
import { dropAt, mergeFiles, packOutputs } from '../lib/multiOut.js'
import { baseName } from '../lib/files.js'
import { useT, tf } from '../lib/i18n.js'

/** PowerPoint deck -> 16:9 PDF, parsed and written entirely in the browser. */
export default function PowerpointToPdf() {
  const { t } = useT()
  const [files, setFiles] = useState([])
  const [decks, setDecks] = useState([]) // aligned with files by index
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState('')
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  const onPick = async (incoming) => {
    const fresh = mergeFiles(files, incoming)
    setResult(null)
    setError(null)
    if (fresh.length === files.length) return
    const added = fresh.slice(files.length)
    setFiles(fresh)
    setBusy(true)
    try {
      const parsed = []
      for (const f of added) {
        setStage(`Membaca ${f.name}...`)
        parsed.push(await parsePptx(f))
      }
      setDecks((prev) => [...prev, ...parsed])
    } catch (e) {
      setFiles((prev) => prev.slice(0, fresh.length - added.length))
      setError(e)
    } finally {
      setBusy(false)
      setStage('')
    }
  }

  const removeAt = (i) => {
    setFiles((prev) => dropAt(prev, i))
    setDecks((prev) => dropAt(prev, i))
    setResult(null)
  }

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const outputs = []
      for (let i = 0; i < decks.length; i += 1) {
        setStage(decks.length > 1 ? `Konversi ${i + 1} dari ${decks.length}...` : 'Menulis PDF...')
        const blob = await slidesToPdf(decks[i].slides)
        outputs.push({ blob, filename: `${baseName(files[i].name)}.pdf` })
      }
      const packed = await packOutputs(outputs, 'ByteDoc_PowerPoint_to_PDF.zip')
      setResult({ ...packed, inputBytes: files.reduce((n, f) => n + f.size, 0), outputBytes: packed.blob.size })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
      setStage('')
    }
  }

  const slides = decks.reduce((n, d) => n + d.slides.length, 0)

  return (
    <ToolShell
      toolId="powerpoint-to-pdf"
      files={files}
      onFiles={onPick}
      onClear={() => {
        setFiles([])
        setDecks([])
      }}
      busy={busy}
      progressLabel={stage || t('ui.converting')}
      error={error}
      result={result}
      panel={
        files.length > 0 && (
          <div className="space-y-4">
            {slides > 0 && <div className="text-xs text-slate-500">{tf('ui.slidesCount', { n: slides })}</div>}
          </div>
        )
      }
      cta={{
        label: t('convert.toPdf'),
        onClick: run,
        disabled: decks.length === 0,
      }}
    >
      {files.length > 0 && <DocumentFileCards files={files} onRemove={removeAt} />}
    </ToolShell>
  )
}
