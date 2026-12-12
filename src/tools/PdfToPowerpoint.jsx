import { useState } from 'react'
import ToolShell from '../components/ToolShell.jsx'
import PdfCardGrid from '../components/PdfCardGrid.jsx'
import { openPdfJs, renderPageToCanvas } from '../lib/pdfjs.js'
import { readPdfPageItems } from '../lib/pdfTextExtraction.js'
import { dropAt, mergeFiles, packOutputs } from '../lib/multiOut.js'
import { fitToSlide, slideDimensionsForPage } from '../lib/pptxLayout.js'
import { slideBlocksForPage } from '../lib/pptxTextModel.js'
import { pageHasText } from '../lib/pdfDocxModel.js'
import { usePdfMetaList } from '../lib/hooks.js'
import { baseName } from '../lib/files.js'
import { useT, tf } from '../lib/i18n.js'

const RENDER_SCALE = 2

/** One source page becomes one slide; scanned pages retain an image reference. */
export async function fillSlide(pptx, pdf, pageIndex, onProgress, _lang = 'en', pageSize = null) {
  const page = await pdf.getPage(pageIndex)
  const viewport = page.getViewport({ scale: 1 })
  const slideSize = pageSize || slideDimensionsForPage(viewport.width, viewport.height)
  const items = await readPdfPageItems(pdf, pageIndex, onProgress)
  const ocrPage = items.some((item) => item.source === 'ocr')
  const blocks = slideBlocksForPage(items, viewport.width, viewport.height, slideSize.width, slideSize.height)

  const slide = pptx.addSlide()
  let canvas = null
  if (ocrPage || !pageHasText(items)) {
    const rendered = await renderPageToCanvas(pdf, pageIndex, RENDER_SCALE)
    canvas = rendered.canvas
    slide.addImage({
      data: canvas.toDataURL('image/png'),
      ...fitToSlide(canvas.width, canvas.height, slideSize.width, slideSize.height),
    })
    if (!ocrPage) {
      canvas.width = 0
      canvas.height = 0
      return
    }
  }

  const editableParagraphs = blocks.filter((block) => block.text.length >= 45 && block.text.includes('\n'))
  const graphicRegionBottom = editableParagraphs.length
    ? Math.min(...editableParagraphs.map((block) => block.y))
    : 0
  if (ocrPage && canvas && graphicRegionBottom > slideSize.height * 0.3) {
    const cropHeight = Math.max(1, Math.min(canvas.height, Math.round((graphicRegionBottom / slideSize.height) * canvas.height)))
    const cropCanvas = document.createElement('canvas')
    cropCanvas.width = canvas.width
    cropCanvas.height = cropHeight
    cropCanvas.getContext('2d').drawImage(canvas, 0, 0, canvas.width, cropHeight, 0, 0, canvas.width, cropHeight)
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: slideSize.width,
      h: graphicRegionBottom,
      fill: { color: 'FFFFFF' },
      line: { color: 'FFFFFF', transparency: 100 },
    })
    slide.addImage({ data: cropCanvas.toDataURL('image/png'), x: 0, y: 0, w: slideSize.width, h: graphicRegionBottom })
    cropCanvas.width = 0
    cropCanvas.height = 0
  }

  blocks.forEach((b) => {
    const editableParagraph = ocrPage && editableParagraphs.includes(b)
    if (editableParagraph) {
      slide.addShape(pptx.ShapeType.rect, {
        x: b.x,
        y: b.y,
        w: Math.min(slideSize.width - b.x, b.w + 0.12),
        h: Math.min(slideSize.height - b.y, b.h + 0.08),
        fill: { color: 'FFFFFF' },
        line: { color: 'FFFFFF', transparency: 100 },
      })
    }
    slide.addText(b.text, {
      x: b.x,
      y: b.y,
      w: b.w,
      h: b.h,
      fontSize: b.fontSize,
      fontFace: 'Arial',
      color: '1E293B',
      bold: b.bold,
      valign: 'top',
      align: 'left',
      margin: 0,
      wrap: true,
      isTextBox: true,
      ...(ocrPage && !editableParagraph ? { transparency: 100, objectName: 'Editable OCR text layer' } : {}),
    })
  })
  if (canvas) {
    canvas.width = 0
    canvas.height = 0
  }
}

/** PDF -> widescreen .pptx with editable text boxes, one slide per page. */
export default function PdfToPowerpoint() {
  const { t, lang } = useT()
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
      const pptxmod = await import('pptxgenjs')
      const PptxGenJS = pptxmod.default ?? pptxmod.PptxGenJS ?? pptxmod
      const outputs = []

      for (let i = 0; i < files.length; i += 1) {
        setStage(files.length > 1 ? tf('ui.convertingFile', { n: i + 1, total: files.length }) : 'Menyusun presentasi...')
        const pptx = new PptxGenJS()
        const bytes = new Uint8Array(await files[i].arrayBuffer())
        const pdf = await openPdfJs(bytes)
        try {
          const firstPage = await pdf.getPage(1)
          const viewport = firstPage.getViewport({ scale: 1 })
          const pageSize = slideDimensionsForPage(viewport.width, viewport.height)
          pptx.defineLayout({ name: 'PDF_PAGE', width: pageSize.width, height: pageSize.height })
          pptx.layout = 'PDF_PAGE'
          for (let p = 1; p <= pdf.numPages; p += 1) {
            setStage(`Membaca teks halaman ${p} dari ${pdf.numPages} dengan OCR bila diperlukan...`)
            await fillSlide(pptx, pdf, p, undefined, lang, pageSize)
          }
        } finally {
          await pdf.destroy()
        }

        outputs.push({ blob: await pptx.write({ outputType: 'blob' }), filename: `${baseName(files[i].name)}.pptx` })
      }

      const packed = await packOutputs(outputs, 'ByteDoc_PDF_to_PowerPoint.zip')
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
      toolId="pdf-to-powerpoint"
      files={files}
      onFiles={onPick}
      onClear={() => { setFiles([]); setResult(null); setError(null) }}
      busy={busy}
      progressLabel={stage || t('ui.converting')}
      error={error}
      result={result}
      panel={null}
      cta={{
        label: t('convert.toPowerpoint'),
        onClick: run,
        disabled: files.length === 0,
      }}
    >
      {files.length > 0 && <PdfCardGrid files={files} meta={meta} onRemove={removeAt} />}
    </ToolShell>
  )
}
