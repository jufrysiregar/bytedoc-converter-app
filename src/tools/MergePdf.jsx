import { useEffect, useState } from 'react'
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { FileText, Info } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import FileCard from '../components/FileCard.jsx'
import { PDFDocument, loadPdfLib, pdfBlob } from '../lib/pdfjs.js'
import { formatBytes } from '../lib/files.js'
import { useT } from '../lib/i18n.js'
import { usePdfMetaList } from '../lib/hooks.js'

function PdfFileCard({ file, meta, onRemove }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: file.uid })
  const { t } = useT()
  return (
    <FileCard
      label={file.name}
      url={meta?.thumb || undefined}
      info={
        meta?.error
          ? String(meta.error)
          : meta?.pages != null
            ? `${formatBytes(file.size)} · ${meta.pages} ${t('ui.pagesShort')}`
            : formatBytes(file.size)
      }
      nodeRef={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.9 : undefined,
        zIndex: isDragging ? 10 : undefined,
      }}
      handleProps={{ ...attributes, ...listeners }}
      onRemove={() => onRemove(file)}
      glyph={
        <div className="flex h-[150px] w-[110px] flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-slate-300 bg-white shadow-sm">
          <FileText size={30} className="text-blue-600" />
          <span className="text-[11px] font-bold text-slate-500">
            {meta?.error ? 'unreadable' : meta?.pages != null ? `${meta.pages} pages` : '…'}
          </span>
        </div>
      }
    />
  )
}

export default function MergePdf() {
  const [files, setFiles] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const meta = usePdfMetaList(files)
  const { t } = useT()
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  useEffect(() => {
    setError(null)
    setResult(null)
  }, [files])

  const addFiles = (incoming) => {
    const fresh = incoming.filter(
      (f) => !files.some((e) => e.name === f.name && e.size === f.size && e.lastModified === f.lastModified)
    )
    setFiles((cur) => [
      ...cur,
      ...fresh.map((f) => Object.assign(f, { uid: `${f.name}-${f.size}-${Date.now()}-${Math.random()}` })),
    ])
  }

  const onDragEnd = (e) => {
    const { active, over } = e
    if (!over || active.id === over.id) return
    setFiles((cur) => arrayMove(cur, cur.findIndex((f) => f.uid === active.id), cur.findIndex((f) => f.uid === over.id)))
  }

  const merge = async () => {
    setBusy(true)
    setError(null)
    try {
      const out = await PDFDocument.create()
      out.setProducer('ByteDoc')
      out.setCreator('ByteDoc | Merge PDF')
      let inputBytes = 0
      for (const f of files) {
        const bytes = new Uint8Array(await f.arrayBuffer())
        inputBytes += f.size
        const src = await loadPdfLib(bytes)
        const pages = await out.copyPages(src, src.getPageIndices())
        pages.forEach((p) => out.addPage(p))
      }
      const blob = await pdfBlob(out)
      setResult({
        blob,
        filename: 'bytedoc-merged.pdf',
        inputBytes,
        outputBytes: blob.size,
        note: `${files.length} files merged into one PDF.`,
      })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      toolId="merge-pdf"
      files={files}
      onFiles={addFiles}
      onClear={() => setFiles([])}
      busy={busy}
      progressLabel="Merging documents…"
      error={error}
      result={result}
      cta={{
        label: t('tool.merge-pdf'),
        onClick: merge,
        disabled: files.length < 2,
      }}
      panel={
        /* iLovePDF keeps this column to one line of guidance: no stat boxes,
           no bullet list, no size readout */
        <div className="flex items-start gap-3 rounded-lg border border-[#90CAF9] bg-[#E8F4FD] p-4 text-[13.5px] leading-relaxed text-[#1E293B]">
          <Info size={20} className="mt-0.5 shrink-0 text-[#1976D2]" />
          <p>{t('merge.info')}</p>
        </div>
      }
    >
      {files.length > 0 && (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={files.map((f) => f.uid)} strategy={rectSortingStrategy}>
            <div className="flex flex-wrap items-center justify-center gap-6 py-4">
              {files.map((f, i) => (
                <PdfFileCard key={f.uid} file={f} meta={meta[i]} onRemove={(target) => setFiles((cur) => cur.filter((x) => x.uid !== target.uid))} />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </ToolShell>
  )
}
