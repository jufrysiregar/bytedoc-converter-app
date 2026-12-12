import { useState } from 'react'
import JSZip from 'jszip'
import ToolShell from '../components/ToolShell.jsx'
import PdfCardGrid from '../components/PdfCardGrid.jsx'
import { openPdfJs } from '../lib/pdfjs.js'
import { readPdfPageItems } from '../lib/pdfTextExtraction.js'
import { scanNoteFor, sheetModelForItems, sheetNameFor } from '../lib/pdfXlsModel.js'
import { dropAt, mergeFiles, packOutputs } from '../lib/multiOut.js'
import { usePdfMetaList } from '../lib/hooks.js'
import { baseName } from '../lib/files.js'
import { useT, tf } from '../lib/i18n.js'

async function addWrappedCellStyle(workbookBytes, sheetCount) {
  const zip = await JSZip.loadAsync(workbookBytes)
  const stylesFile = zip.file('xl/styles.xml')
  if (!stylesFile) return workbookBytes
  let styles = await stylesFile.async('string')
  const cellXfs = styles.match(/<cellXfs\b([^>]*)>([\s\S]*?)<\/cellXfs>/)
  if (!cellXfs) return workbookBytes
  const count = Number(cellXfs[1].match(/\bcount="(\d+)"/)?.[1] || 0)
  const styleIndex = count
  const nextXfs = `<cellXfs${cellXfs[1].replace(/\bcount="\d+"/, `count="${count + 1}"`)}>${cellXfs[2]}<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>`
  styles = styles.replace(cellXfs[0], nextXfs)
  zip.file('xl/styles.xml', styles)

  for (let sheet = 1; sheet <= sheetCount; sheet += 1) {
    const file = zip.file(`xl/worksheets/sheet${sheet}.xml`)
    if (!file) continue
    const xml = await file.async('string')
    const styled = xml.replace(/<c\b([^>]*?)(\/?>)/g, (_match, attrs, close) => {
      const nextAttrs = /\bs="\d+"/.test(attrs)
        ? attrs.replace(/\bs="\d+"/, `s="${styleIndex}"`)
        : `${attrs} s="${styleIndex}"`
      return `<c${nextAttrs}${close}`
    })
    zip.file(`xl/worksheets/sheet${sheet}.xml`, styled)
  }
  return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' })
}

export async function buildWorkbook(file, XLSX, lang = 'en', onProgress) {
  const wb = XLSX.utils.book_new()
  const bytes = new Uint8Array(await file.arrayBuffer())
  const pdf = await openPdfJs(bytes)
  try {
    for (let p = 1; p <= pdf.numPages; p += 1) {
      onProgress?.(p, pdf.numPages)
      const page = await pdf.getPage(p)
      const viewport = page.getViewport({ scale: 1 })
      const items = await readPdfPageItems(pdf, p)
      const model = sheetModelForItems(items, viewport.width)
      const aoa = model.aoa.length ? model.aoa : [[scanNoteFor(p, lang)]]
      const ws = XLSX.utils.aoa_to_sheet(aoa)
      ws['!cols'] = model.widths
      ws['!rows'] = model.heights
      if (model.merges.length) ws['!merges'] = model.merges
      XLSX.utils.book_append_sheet(wb, ws, sheetNameFor(p, lang))
    }
  } finally {
    await pdf.destroy()
  }
  return wb
}

/** PDF -> .xlsx: one worksheet per page, coordinate-aligned cells, sized columns. */
export default function PdfToExcel() {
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
      const XLSX = (await import('xlsx')).default ?? (await import('xlsx'))
      const outputs = []

      for (let i = 0; i < files.length; i += 1) {
        setStage(files.length > 1 ? tf('ui.convertingFile', { n: i + 1, total: files.length }) : 'Menulis workbook Excel...')
        const wb = await buildWorkbook(files[i], XLSX, lang, (page, total) => {
          setStage(`Membaca teks halaman ${page} dari ${total} dengan OCR bila diperlukan...`)
        })
        const rawWorkbook = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
        const out = await addWrappedCellStyle(rawWorkbook, wb.SheetNames.length)
        outputs.push({
          blob: new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
          filename: `${baseName(files[i].name)}.xlsx`,
        })
      }

      const packed = await packOutputs(outputs, 'ByteDoc_PDF_to_Excel.zip')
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
      toolId="pdf-to-excel"
      files={files}
      onFiles={onPick}
      onClear={() => { setFiles([]); setResult(null); setError(null) }}
      busy={busy}
      progressLabel={stage || t('ui.converting')}
      error={error}
      result={result}
      panel={null}
      cta={{
        label: t('convert.toExcel'),
        onClick: run,
        disabled: files.length === 0,
      }}
    >
      {files.length > 0 && <PdfCardGrid files={files} meta={meta} onRemove={removeAt} />}
    </ToolShell>
  )
}
