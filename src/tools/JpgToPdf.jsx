import { useEffect, useState } from 'react'
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Image, RectangleHorizontal, RectangleVertical } from 'lucide-react'

import JSZip from 'jszip'
import ToolShell from '../components/ToolShell.jsx'
import FileCard from '../components/FileCard.jsx'
import { PDFDocument, pdfBlob } from '../lib/pdfjs.js'
import { loadImageBlob } from '../lib/image.js'
import { orientationBakeMode, readJpegExifOrientation, readJpegSize, redrawCanvas, rotateCanvas, uprightCanvas } from '../lib/exif.js'
import { baseName, formatBytes } from '../lib/files.js'
import {
  MARGIN_PX,
  MARGINS,
  PAGE_SIZES,
  initialOrientation,
  pagePoints,
  pageRatio,
  placeImage,
  rotatedSize,
  sheetBox,
} from '../lib/pageGeometry.js'

// One box only, like the reference: solid frame = no margin, dashed frame = margin.
// The glyph shrinks as the margin grows, so the white border reads without a second outline.
const MARGIN_GLYPH = { none: 'h-9 w-9', small: 'h-8 w-8', big: 'h-6 w-6' }

// iLovePDF selection styling: charcoal border + light grey FILL when active,
// white + light grey when not, never red. Shared by Orientation and Margin.
const OPT_BASE = 'flex flex-col items-center gap-2 rounded-xl transition-colors'
const OPT_ACTIVE = 'border-[1.5px] border-[#33333B] bg-[#F3F4F6] font-semibold text-[#1E1E24] shadow-xs'
const OPT_IDLE = 'border border-gray-200 bg-white text-slate-500 hover:border-gray-300'

/**
 * Live paper sheet. Its box is the actual PDF page (same pagePoints()/pageRatio()
 * the exporter uses), contain-fitted into the card frame, and the picture inside
 * is drawn upright, orientation only ever changes the page, never the photo.
 */
function PaperSheet({ entry, pageSize, orientation, margin, fill = false }) {
  const pad = MARGIN_PX[margin] ?? 0
  const rot = entry.rotation || 0
  const afterRot = rotatedSize(entry.dims, rot)
  const ratio = pageRatio({ pageSize, orientation, imgW: afterRot.w, imgH: afterRot.h })
  const { w: sheetW, h: sheetH } = sheetBox(ratio)

  const innerW = Math.max(1, sheetW - pad * 2)
  const innerH = Math.max(1, sheetH - pad * 2)
  // the <img> layout box is swapped for 90/270 so the rotated picture still fits exactly
  const swap = Math.abs(rot % 180) === 90
  const boxW = swap ? innerH : innerW
  const boxH = swap ? innerW : innerH

  return (
    <div
      className="flex items-center justify-center overflow-hidden rounded-[2px] bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)] transition-all duration-200"
      style={{ width: sheetW, height: sheetH, padding: pad }}
    >
      <img
        src={entry.url}
        alt={entry.file.name}
        className={fill ? 'object-cover' : 'object-contain'}
        style={{ width: boxW, height: boxH, transform: rot ? `rotate(${rot}deg)` : undefined }}
        draggable={false}
      />
    </div>
  )
}

function ImgCard({ entry, onRemove, onRotate, pageSize, orientation, margin, fill }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: entry.uid })
  const info = entry.dims
    ? `${formatBytes(entry.file.size)} - ${entry.dims.w}x${entry.dims.h}`
    : formatBytes(entry.file.size)
  return (
    <FileCard
      label={entry.file.name}
      info={info}
      nodeRef={setNodeRef}
      sheet={<PaperSheet entry={entry} pageSize={pageSize} orientation={orientation} margin={margin} fill={fill} />}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.9 : undefined,
        zIndex: isDragging ? 10 : undefined,
      }}
      handleProps={{ ...attributes, ...listeners }}
      onRotate={() => onRotate(entry)}
      onRemove={() => onRemove(entry)}
    />
  )
}

export default function JpgToPdf() {
  const [entries, setEntries] = useState([])
  const [orientation, setOrientation] = useState('portrait')
  const [pageSize, setPageSize] = useState('a4')
  const [margin, setMargin] = useState('small')
  const [merge, setMerge] = useState(true)
  const [fill, setFill] = useState(false)
  const [sortDir, setSortDir] = useState('asc')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  useEffect(
    () => () => {
      entries.forEach((e) => URL.revokeObjectURL(e.url))
    },
    // revoke only on unmount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  const addFiles = (fs) => {
    setResult(null)
    const added = fs.map((f) => ({
      uid: `${f.name}-${f.size}-${Math.random()}`,
      file: f,
      url: URL.createObjectURL(f),
      rotation: 0,
      dims: null,
    }))
    // With "Fit" and an empty workspace, seed the toggle from the first picture's
    // own orientation so a landscape photo gets a landscape page. The user can
    // still flip it freely afterwards, nothing is disabled.
    const seedOrientation = pageSize === 'fit' && entries.length === 0
    setEntries((cur) => [...cur, ...added])
    // natural size drives the live paper preview
    added.forEach((e, i) => {
      loadImageBlob(e.file)
        .then((img) => {
          const dims = { w: img.naturalWidth, h: img.naturalHeight }
          setEntries((cur) => cur.map((x) => (x.uid === e.uid ? { ...x, dims } : x)))
          if (seedOrientation && i === 0) {
            const seeded = initialOrientation(dims)
            if (seeded) setOrientation(seeded)
          }
        })
        .catch(() => {})
    })
  }

  const onDragEnd = (e) => {
    const { active, over } = e
    if (!over || active.id === over.id) return
    setEntries((cur) => arrayMove(cur, cur.findIndex((x) => x.uid === active.id), cur.findIndex((x) => x.uid === over.id)))
  }

  // A -> Z, then Z -> A on the next click. Drag order stays editable afterwards.
  const toggleSort = () => {
    const next = sortDir === 'asc' ? 'desc' : 'asc'
    setSortDir(next)
    const byName = (a, b) => a.file.name.localeCompare(b.file.name, undefined, { numeric: true, sensitivity: 'base' })
    setEntries((cur) => [...cur].sort((a, b) => (next === 'asc' ? byName(a, b) : byName(b, a))))
  }

  const embedImage = async (out, entry) => {
    const isPng = entry.file.type === 'image/png'
    const bytes = new Uint8Array(await entry.file.arrayBuffer())
    // EXIF 1 (or PNG) means the stored pixels are already upright, so the raw
    // bytes can go straight in. Anything else needs a bake, decided below from
    // what the browser actually reported, never from a guess.
    const exif = isPng ? 1 : readJpegExifOrientation(bytes)
    if (!entry.rotation && exif <= 1) {
      return isPng ? out.embedPng(bytes) : out.embedJpg(bytes)
    }

    const img = await loadImageBlob(entry.file)
    const shown = { w: img.naturalWidth, h: img.naturalHeight }
    const stored = isPng ? null : readJpegSize(bytes)
    const mode = orientationBakeMode({ exif, stored, shown })

    let base = img
    let bw = shown.w
    let bh = shown.h
    if (mode === 'matrix') {
      // the browser ignored EXIF: the stored pixels really are sideways
      const baked = uprightCanvas(img, exif)
      base = baked.canvas || img
      bw = baked.w
      bh = baked.h
    } else if (mode === 'redraw') {
      // the browser already applied EXIF (that is why shown != stored): copy what
      // it paints. Applying exifTransform here would rotate the photo TWICE.
      base = redrawCanvas(img, shown.w, shown.h)
      bw = base.width
      bh = base.height
    }

    // and only then the user's own card rotation
    if (entry.rotation) {
      const turned = rotateCanvas(base, bw, bh, entry.rotation)
      if (base !== img && base !== turned) {
        base.width = 0
        base.height = 0
      }
      base = turned
      bw = base.width
      bh = base.height
    }

    const dataUrl = base.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.95)
    if (base !== img) {
      base.width = 0
      base.height = 0
    }
    return isPng ? out.embedPng(dataUrl) : out.embedJpg(dataUrl)
  }

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const marginPt = MARGINS[margin]
      const buildInto = async (out, list) => {
        for (const entry of list) {
          const img = await embedImage(out, entry)
          // img.width/height are already AFTER the user's explicit rotation (pixels
          // are re-baked), which is exactly what the card preview feeds pagePoints().
          // The page orientation NEVER rotates the picture, it only picks the page box.
          const [pw, ph] = pagePoints({ pageSize, orientation, imgW: img.width, imgH: img.height })
          // pdf-lib has no orientation flag: the explicit [pw, ph] IS the page,
          // so width/height can never be swapped behind our back.
          const page = out.addPage([pw, ph])
          const { drawW, drawH, x, y } = placeImage({
            pageW: pw,
            pageH: ph,
            marginPt,
            imgW: img.width,
            imgH: img.height,
            mode: fill ? 'cover' : 'contain',
          })
          page.drawImage(img, { x, y, width: drawW, height: drawH })
        }
      }

      let blob
      let filename
      if (merge) {
        const out = await PDFDocument.create()
        out.setProducer('ByteDoc')
        await buildInto(out, entries)
        blob = await pdfBlob(out)
        filename = 'bytedoc-images.pdf'
      } else {
        const zip = new JSZip()
        for (const entry of entries) {
          const out = await PDFDocument.create()
          out.setProducer('ByteDoc')
          await buildInto(out, [entry])
          zip.file(`${baseName(entry.file.name)}.pdf`, await pdfBlob(out))
        }
        blob = await zip.generateAsync({ type: 'blob' })
        filename = 'bytedoc-images.zip'
      }
      const inputBytes = entries.reduce((a, e) => a + e.file.size, 0)
      setResult({
        blob,
        filename,
        inputBytes,
        outputBytes: blob.size,
        note: `${entries.length} image${entries.length === 1 ? '' : 's'} converted${entries.some((e) => e.rotation) ? ' (rotations baked in)' : ''}.`,
      })
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      toolId="jpg-to-pdf"
      files={entries.map((e) => e.file)}
      onFiles={addFiles}
      onClear={() => {
        entries.forEach((e) => URL.revokeObjectURL(e.url))
        setEntries([])
        setResult(null)
      }}
      busy={busy}
      progressLabel="Placing images on pages…"
      error={error}
      result={result}
      panelTitle="Image to PDF"
      sort={{ dir: sortDir, onToggle: toggleSort }}
      cta={{
        label: 'Convert to PDF',
        onClick: run,
        disabled: entries.length === 0,
      }}
      panel={
        <div className="space-y-7">
          {/* 1 · orientation, large visual toggles (disabled for "Fit") */}
          <div>
            <div className="mb-2 text-[15px] font-bold uppercase tracking-wider text-slate-500">Page orientation</div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { id: 'portrait', label: 'Portrait', Icon: RectangleVertical },
                { id: 'landscape', label: 'Landscape', Icon: RectangleHorizontal },
              ].map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setOrientation(o.id)}
                  aria-pressed={orientation === o.id}
                  className={`${OPT_BASE} px-3 py-5 ${orientation === o.id ? OPT_ACTIVE : OPT_IDLE}`}
                >
                  <o.Icon size={38} strokeWidth={2.2} />
                  <span className="text-[16px] font-bold">{o.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 2 · page size */}
          <div>
            <label htmlFor="jpg-pdf-size" className="mb-2 block text-[15px] font-bold uppercase tracking-wider text-slate-500">
              Page size
            </label>
            <select
              id="jpg-pdf-size"
              value={pageSize}
              onChange={(e) => setPageSize(e.target.value)}
              className="h-[52px] w-full rounded-lg border border-gray-300 bg-white px-4 text-[16px] text-[#1E1E24] focus:border-[#33333B] focus:outline-none"
            >
              {Object.entries(PAGE_SIZES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>

          {/* 3 · margin, visual cards */}
          <div>
            <div className="mb-2 text-[15px] font-bold uppercase tracking-wider text-slate-500">Margin</div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'none', label: 'No margin' },
                { id: 'small', label: 'Small' },
                { id: 'big', label: 'Big' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMargin(m.id)}
                  className={`${OPT_BASE} p-3 py-5 ${margin === m.id ? OPT_ACTIVE : OPT_IDLE}`}
                >
                  {/* ONE frame: solid when there is no margin, dashed when there is.
                      The glyph gets smaller as the margin grows, no second outline. */}
                  <span
                    className={`flex h-16 w-full items-center justify-center rounded-md border-2 border-current ${
                      m.id === 'none' ? 'border-solid' : 'border-dashed'
                    }`}
                  >
                    <Image className={MARGIN_GLYPH[m.id]} strokeWidth={1.8} />
                  </span>
                  <span className="text-[16px] font-bold">{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 4 · fill page (crop), opt-in, because it removes picture */}
          <label className="flex cursor-pointer select-none items-start gap-3">
            <input
              type="checkbox"
              checked={fill}
              onChange={(e) => setFill(e.target.checked)}
              className="mt-0.5 h-6 w-6 rounded border-[1.5px] border-[#33333B] accent-[#33333B]"
            />
            <span className="text-[16px] leading-snug text-[#33333B]">Fill the page (crop the photo, no white border)</span>
          </label>

          {/* 5 · merge */}
          <label className="flex cursor-pointer select-none items-start gap-3 pt-1">
            <input
              type="checkbox"
              checked={merge}
              onChange={(e) => setMerge(e.target.checked)}
              className="mt-0.5 h-6 w-6 rounded border-[1.5px] border-[#33333B] accent-[#33333B]"
            />
            <span className="text-[16px] leading-snug text-[#33333B]">Merge all images in one PDF file</span>
          </label>
        </div>
      }
    >
      {entries.length > 0 && (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={entries.map((e) => e.uid)} strategy={rectSortingStrategy}>
            <div className="flex flex-wrap content-start items-start justify-center gap-6">
              {entries.map((e) => (
                <ImgCard
                  key={e.uid}
                  entry={e}
                  pageSize={pageSize}
                  orientation={orientation}
                  margin={margin}
                  fill={fill}
                  onRemove={(target) =>
                    setEntries((cur) => {
                      URL.revokeObjectURL(target.url)
                      return cur.filter((x) => x.uid !== target.uid)
                    })
                  }
                  onRotate={(target) => setEntries((cur) => cur.map((x) => (x.uid === target.uid ? { ...x, rotation: (x.rotation + 90) % 360 } : x)))}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </ToolShell>
  )
}
