import { useState } from 'react'
import { DndContext, PointerSensor, rectIntersection, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Check } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import FileCard from '../components/FileCard.jsx'
import { PDFDocument, pdfBlob } from '../lib/pdfjs.js'
import { baseName } from '../lib/files.js'
import { usePdfFile } from '../lib/hooks.js'

function PageCard({ page, onRotate, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: page.key })
  return (
    <FileCard
      url={page.url}
      label={`Page ${page.key + 1}`}
      footer={page.rotation ? `${page.rotation}°` : `#${page.key + 1}`}
      rotation={page.rotation || 0}
      nodeRef={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.9 : undefined,
        zIndex: isDragging ? 10 : undefined,
      }}
      handleProps={{ ...attributes, ...listeners }}
      onRotate={() => onRotate(page)}
      onRemove={() => onDelete(page)}
    />
  )
}

export default function OrganizePdf() {
  const [file, setFile] = useState(null)
  const { pdfDoc, thumbs, loading } = usePdfFile(file)
  const [edited, setEdited] = useState(null) // { source, items }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  const working =
    edited && edited.source === file ? edited.items : thumbs.map((t, i) => ({ key: i, url: t.url, rotation: 0 }))

  const setWorking = (updater) =>
    setEdited({
      source: file,
      items: typeof updater === 'function' ? updater(working) : updater,
    })

  const onDragEnd = (e) => {
    const { active, over } = e
    if (!over || active.id === over.id) return
    setWorking((cur) => arrayMove(cur, cur.findIndex((p) => p.key === active.id), cur.findIndex((p) => p.key === over.id)))
  }

  const apply = async () => {
    setBusy(true)
    setError(null)
    try {
      if (!working.length) throw new Error('No pages left, nothing to save.')
      const out = await PDFDocument.create()
      const copied = await out.copyPages(
        pdfDoc,
        working.map((p) => p.key)
      )
      copied.forEach((page, i) => {
        const base = page.getRotation().angle
        page.setRotation({ angle: (base + working[i].rotation) % 360 })
        out.addPage(page)
      })
      const blob = await pdfBlob(out)
      setResult({
        blob,
        filename: `${baseName(file.name)}_organized.pdf`,
        inputBytes: file.size,
        outputBytes: blob.size,
        note: `${working.length} pages in the new order.`,
      })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      toolId="organize-pdf"
      files={file ? [file] : []}
      onFiles={(fs) => {
        setFile(fs[0] || null)
        setEdited(null)
        setResult(null)
      }}
      onClear={() => {
        setFile(null)
        setEdited(null)
      }}
      busy={busy || loading}
      progressLabel="Applying new order…"
      error={error}
      result={result}
      panel={
        file && pdfDoc && (
          <div className="space-y-4">
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-500">
              <li>• Drag thumbnails to reorder pages</li>
              <li>• Rotate button turns a page 90° clockwise</li>
              <li>• Trash button removes that page</li>
            </ul>
            <div className="rounded-xl bg-slate-50 p-3 text-center text-sm font-bold text-ink-900">
              {working.length} page{working.length === 1 ? '' : 's'}
            </div>
            <button
              type="button"
              disabled={busy || !working.length}
              onClick={apply}
              className="flex w-full items-center justify-center gap-2 rounded-lg btn-brand px-6 py-3.5 text-sm font-bold"
            >
              <Check size={17} />
              Apply &amp; download
            </button>
          </div>
        )
      }
    >
      {file && (
        <DndContext sensors={sensors} collisionDetection={rectIntersection} onDragEnd={onDragEnd}>
          <SortableContext items={working.map((p) => p.key)} strategy={rectSortingStrategy}>
            <div className="flex flex-wrap items-center justify-center gap-6">
              {working.map((p) => (
                <PageCard
                  key={p.key}
                  page={p}
                  onRotate={(page) =>
                    setWorking((cur) => cur.map((x) => (x.key === page.key ? { ...x, rotation: (x.rotation + 90) % 360 } : x)))
                  }
                  onDelete={(page) => setWorking((cur) => cur.filter((x) => x.key !== page.key))}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </ToolShell>
  )
}
