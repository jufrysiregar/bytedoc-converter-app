import { useState } from 'react'
import ToolShell from '../components/ToolShell.jsx'
import PdfCardGrid from '../components/PdfCardGrid.jsx'
import { openPdfJs, renderPageToCanvas } from '../lib/pdfjs.js'
import { readPdfPageItems } from '../lib/pdfTextExtraction.js'
import { docModelFromPages, pageHasText } from '../lib/pdfDocxModel.js'
import { dropAt, mergeFiles, packOutputs } from '../lib/multiOut.js'
import { usePdfMetaList } from '../lib/hooks.js'
import { baseName } from '../lib/files.js'
import { useT, tf } from '../lib/i18n.js'

/** A text-less page becomes a real image in the .docx so nothing exports blank. */
const IMAGE_SCALE = 1.75
const MAX_IMAGE_WIDTH = 620

/**
 * HTMLCanvasElement.toBlob is callback based, not promise based. Passing only a
 * mime string throws "parameter 1 is not of type 'Function'", which is what
 * crashed the scanned-page fallback. Wrap it in a real Promise.
 */
function canvasToPngBytes(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((result) => {
      if (!result) {
        reject(new Error('Canvas toBlob returned null'))
        return
      }
      result.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)), reject)
    }, 'image/png')
  })
}

export async function buildDocx(file, { ImageRun, PageBreak, Paragraph, Document, HeadingLevel, Packer, TextRun }, onProgress) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const pdf = await openPdfJs(bytes)
  try {
    const items = []
    for (let page = 1; page <= pdf.numPages; page += 1) {
      onProgress?.(page, pdf.numPages)
      items.push(await readPdfPageItems(pdf, page, undefined, { granularity: 'lines' }))
    }
    const model = docModelFromPages(items)
    const children = []
    let imagePages = 0

    for (let i = 0; i < model.length; i += 1) {
      const page = model[i]
      if (!pageHasText(items[i])) {
        /* Keep a page image only when OCR could not recover usable text. */
        const { canvas } = await renderPageToCanvas(pdf, i + 1, IMAGE_SCALE)
        const bytes = await canvasToPngBytes(canvas)
        const width = Math.min(MAX_IMAGE_WIDTH, canvas.width, 580)
        const height = Math.round((canvas.height * width) / canvas.width)
        canvas.width = 0
        canvas.height = 0
        children.push(new Paragraph({ children: [new ImageRun({ type: 'png', data: bytes, transformation: { width, height } })] }))
        imagePages += 1
      } else {
        page.blocks.forEach((block) => {
          if (block.type === 'heading') {
            children.push(new Paragraph({ text: block.text, heading: block.level === 1 ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2 }))
          } else {
            children.push(new Paragraph({ children: [new TextRun(block.text)] }))
          }
        })
      }
      if (!page.isLast) children.push(new Paragraph({ children: [new PageBreak()] }))
    }

    const blob = await Packer.toBlob(new Document({ sections: [{ properties: {}, children }] }))
    return { blob, imagePages, pages: model.length }
  } finally {
    await pdf.destroy()
  }
}

/** PDF -> editable .docx: headings, paragraphs, page breaks, and image fallback. */
export default function PdfToWord() {
  const { t } = useT()
  const [files, setFiles] = useState([])
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState('')
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const meta = usePdfMetaList(files)

  const onPick = (incoming) => {
    setResult(null)
    setError(null)
    setFiles((prev) => mergeFiles(prev, incoming))
  }

  const removeAt = (i) => {
    setFiles((prev) => dropAt(prev, i))
    setResult(null)
  }

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const docx = await import('docx')
      const { Document, Packer, Paragraph, HeadingLevel, PageBreak, TextRun, ImageRun } = docx
      const outputs = []
      for (let i = 0; i < files.length; i += 1) {
        setStage(files.length > 1 ? tf('ui.convertingFile', { n: i + 1, total: files.length }) : 'Menyusun dokumen Word...')
        const built = await buildDocx(
          files[i],
          { Document, Packer, Paragraph, HeadingLevel, PageBreak, TextRun, ImageRun },
          (page, total) => setStage(`Membaca teks halaman ${page} dari ${total} dengan OCR bila diperlukan...`),
        )
        outputs.push({ blob: built.blob, filename: `${baseName(files[i].name)}.docx` })
      }
      const packed = await packOutputs(outputs, 'ByteDoc_PDF_to_Word.zip')
      setResult({ ...packed, inputBytes: files.reduce((n, f) => n + f.size, 0), outputBytes: packed.blob.size })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
      setStage('')
    }
  }

  return (
    <ToolShell
      toolId="pdf-to-word"
      files={files}
      onFiles={onPick}
      onClear={() => { setFiles([]); setResult(null); setError(null) }}
      busy={busy}
      progressLabel={stage || t('ui.converting')}
      error={error}
      result={result}
      panel={null}
      cta={{
        label: t('convert.toWord'),
        onClick: run,
        disabled: files.length === 0,
      }}
    >
      {files.length > 0 && <PdfCardGrid files={files} meta={meta} onRemove={removeAt} />}
    </ToolShell>
  )
}
