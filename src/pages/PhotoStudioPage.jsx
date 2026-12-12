import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Brush, Download, Image as ImageIcon, Trash2, Upload } from 'lucide-react'
import logoUrl from '../assets/logo.png'
import CropFrame from '../components/CropFrame.jsx'
import DrivePickButton from '../components/DrivePickButton.jsx'
import FileExpiryModal from '../components/FileExpiryModal.jsx'
import { useT } from '../lib/i18n.js'
import { setDownloadStage, useFileExpiry } from '../lib/uiState.js'
import { centreCrop, normaliseRect } from '../lib/cropMath.js'
import { colourGate, easeStep, stageOf } from '../lib/progress.js'
import { mapPoint, mapRadius, paintStroke, pushUndo, restoreRegion, snapshotRegion, unionRect } from '../lib/brush.js'
import { compositeCanvas, createMaskLayer, cutout, describeFailure, isSegmenterReady, previewUrl, STAGES, updateMaskLayer } from '../lib/selfie.js'
import { canvasToBlob, downloadBlob, jpegAtTargetQuality, readImageFile } from '../lib/files.js'

/* formal ID-photo sizes in pixels @300 DPI (spec §3 block 2) */
const SIZES = [
  { id: '2x3', w: 236, h: 354 },
  { id: '3x4', w: 354, h: 472 },
  { id: '4x6', w: 472, h: 709 },
]

/* backdrop presets (spec §3 block 1) */
const BACKDROPS = [
  { id: 'original', key: 'studio.original', color: null },
  { id: 'red', key: 'studio.red', color: '#DB1514' },
  { id: 'blue', key: 'studio.blue', color: '#0B4EA2' },
  { id: 'white', key: 'studio.white', color: '#FFFFFF' },
]

const TARGETS = [200, 500]
const ACCEPT = 'image/jpeg,image/png,image/webp'

/* which dictionary label belongs to which part of the progress bar */
const STAGE_LABEL = {
  load: 'studio.stageLoad',
  segment: 'studio.stageSegment',
  refine: 'studio.stageRefine',
  apply: 'studio.stageApply',
}
/* the cut-out resolution: far above any export size here, so no visible loss */
const CUT_MAX_W = 2400

/** Full-screen spinner used while the pipeline runs (same look as the PDF tools). */
function BusyOverlay({ title, detail }) {
  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white px-6 text-center">
      <img src={logoUrl} alt="ByteDoc" className="mb-10 h-16 w-auto object-contain" />
      <h2 className="mb-10 text-[26px] font-bold text-[#33333B] sm:text-[32px]">{title}</h2>
      <div className="h-20 w-20 animate-spin rounded-full border-[5px] border-gray-200 border-t-[#2563EB]" role="status" aria-live="polite" />
      {detail && <p className="mt-6 max-w-md text-sm text-slate-400">{detail}</p>}
    </div>
  )
}

/** One labelled option button in the sidebar. */
function Choice({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`w-full whitespace-normal rounded-xl border px-3 py-2.5 text-center leading-snug text-[13px] font-semibold transition-colors ${
        active
          ? 'border-[#2563EB] bg-[#2563EB] text-white shadow-sm'
          : 'border-gray-200 bg-white text-[#1E1E24] hover:border-[#33333B]'
      }`}
    >
      {children}
    </button>
  )
}

function BlockTitle({ step, title, note }) {
  return (
    <div className="mb-3 flex items-baseline gap-2">
      <span className="text-[11px] font-bold tabular-nums text-slate-400">{step}</span>
      <h3 className="text-[15px] font-bold text-[#33333B]">{title}</h3>
      {note && <span className="ml-auto text-[11px] text-slate-400">{note}</span>}
    </div>
  )
}

/**
 * Unified Photo Studio: background replacement -> crop/resize -> compression,
 * in one page, applied in exactly that pipeline order.
 */
export default function PhotoStudioPage() {
  const { t } = useT()

  const [file, setFile] = useState(null)
  const [img, setImg] = useState(null)
  const [cut, setCut] = useState(null) // { foreground, width, height } for the current image
  const [bg, setBg] = useState('original')
  const [customColor, setCustomColor] = useState('#22C55E')
  const [size, setSize] = useState('original')
  const [customSize, setCustomSize] = useState({ w: 300, h: 400 })
  const [crop, setCrop] = useState(null)
  const [mode, setMode] = useState('balanced')
  const [targetKb, setTargetKb] = useState(200)
  const [format, setFormat] = useState('jpg')
  const [busy, setBusy] = useState(false)
  const [bgBusy, setBgBusy] = useState(false)
  const [stage, setStage] = useState('')
  const [progress, setProgress] = useState(0)
  const [progressLabel, setProgressLabel] = useState('')
  const [modelState, setModelState] = useState('idle') // idle | loading | ready | offline
  const [modelIssue, setModelIssue] = useState(null) // { networkish, message } when offline-ish
  const [retryNonce, setRetryNonce] = useState(0) // bump to re-attempt a failed engine load
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const inputRef = useRef(null)
  const runSeq = useRef(0)
  const bgRevealAt = useRef(0)

  /* manual refinement brush: the mask is the single source of truth, refs hold
     the mutable buffers (a React state array of 3.8M numbers would be insane) */
  const maskRef = useRef(null) // Uint8ClampedArray, cut resolution
  const baseAlphaRef = useRef(null) // untouched AI result, for Reset
  const layerRef = useRef(null) // canvas mirror of maskRef
  const preStrokeRef = useRef(null) // mask copy taken on pointerdown, for Undo
  const strokeRectRef = useRef(null) // dirty area of the running stroke
  const undoRef = useRef([])
  const brushRef = useRef(null)
  const lastRef = useRef(null) // previous stroke point, in mask pixels
  const rafRef = useRef(0)
  /* progress is TWEENED, not echoed: the engine reports a handful of stage
     jumps, and showing those raw is what made the bar sit at 90% then finish */
  const shownRef = useRef(0)
  const targetRef = useRef(0)
  const tweenRef = useRef(0)
  /* the colour actually composited, throttled while the native picker is dragged */
  const [appliedCustom, setAppliedCustom] = useState(customColor)
  const customGateRef = useRef(0)
  const customTimerRef = useRef(0)
  const [brushOn, setBrushOn] = useState(false)
  const [brushMode, setBrushMode] = useState('erase') // erase | restore
  const [brushSize, setBrushSize] = useState(24) // on-screen RADIUS in px
  const [cursorAt, setCursorAt] = useState(null) // {x, y} client px for the ring
  const [maskVersion, setMaskVersion] = useState(0)
  const [undoCount, setUndoCount] = useState(0)

  /* completion screen shares the global rules: muted header + 01:59:59 window */
  const expiry = useFileExpiry(Boolean(result), () => newPhoto())
  useEffect(() => {
    setDownloadStage(Boolean(result))
  }, [result])
  useEffect(() => () => setDownloadStage(false), [])

  /* NOTE the composite uses `appliedCustom`, not `customColor`: the native colour
     picker fires on every mouse-move tick, and each tick would otherwise rebuild
     a 2400x1600 composite. The label follows the finger, the canvas follows a
     150ms gate. */
  const color = useMemo(() => {
    const preset = BACKDROPS.find((b) => b.id === bg)
    if (!preset) return bg === 'custom' ? appliedCustom : null
    return preset.color
  }, [bg, appliedCustom])

  /**
   * Ease the displayed percentage towards the engine's stage target (see
   * src/lib/progress.js). A few coarse callbacks become a continuous 0 -> 100
   * ramp, and the number can never sit frozen waiting for the next stage.
   */
  const reportProgress = useCallback((target) => {
    const clamped = Math.min(1, Math.max(0, target))
    targetRef.current = clamped
    setProgressLabel(t(STAGE_LABEL[stageOf(clamped, STAGES)]))
    if (tweenRef.current) return
    let last = performance.now()
    const step = (now) => {
      const dt = now - last
      last = now
      const { value, settled } = easeStep(shownRef.current, targetRef.current, dt)
      shownRef.current = value
      setProgress(Math.round(value * 100))
      if (settled) {
        tweenRef.current = 0
        return
      }
      tweenRef.current = requestAnimationFrame(step)
    }
    tweenRef.current = requestAnimationFrame(step)
  }, [t])

  useEffect(() => () => cancelAnimationFrame(tweenRef.current), [])

  const target = SIZES.find((s) => s.id === size)
  const ratio = size === 'custom' ? Math.max(0.1, customSize.w / Math.max(1, customSize.h)) : target ? target.w / target.h : null
  const outW = size === 'custom' ? customSize.w : target ? target.w : img ? cut?.width || img.naturalWidth : 0
  const outH = size === 'custom' ? customSize.h : target ? target.h : img ? cut?.height || img.naturalHeight : 0

  /* PNG has no lossy quality knob, so a size target forces JPG (spec §3 block 3) */
  useEffect(() => {
    if (mode === 'target' && format === 'png') setFormat('jpg')
  }, [mode, format])

  /**
   * Drop the working matte + brush history: a matte always belongs to ONE photo,
   * so a new photo (or "Foto Baru") must never inherit the previous one.
   */
  const clearMask = () => {
    maskRef.current = null
    baseAlphaRef.current = null
    layerRef.current = null
    preStrokeRef.current = null
    strokeRectRef.current = null
    undoRef.current = []
    lastRef.current = null
    setUndoCount(0)
    setCursorAt(null)
  }

  /**
   * Taking a (new) photo only SHOWS it, no model, no WASM, no composite. The
   * backdrop goes back to `Asli` and AI runs only on an explicit colour click.
   */
  const acceptFile = useCallback((list) => {
    const f = Array.from(list || []).find((x) => ACCEPT.split(',').includes(x.type))
    if (!f) return
    setResult(null)
    setCut(null)
    setCrop(null)
    setError(null)
    setBg('original')
    setBgBusy(false)
    setModelIssue(null)
    setModelState(isSegmenterReady() ? 'ready' : 'idle')
    shownRef.current = 0
    targetRef.current = 0
    setProgress(0)
    setProgressLabel('')
    clearMask()
    setFile(f)
    readImageFile(f).then((el) => setImg(el)).catch((e) => setError(String(e?.message || e)))
  }, [])

  useEffect(() => {
    if (file) return undefined
    const onDrop = (e) => {
      e.preventDefault()
      acceptFile(e.dataTransfer?.files)
    }
    const onOver = (e) => e.preventDefault()
    window.addEventListener('dragover', onOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('drop', onDrop)
    }
  }, [file, acceptFile])

  /* ---------------- background engine ---------------- */
  useEffect(() => {
    if (isSegmenterReady()) setModelState('ready')
  }, [])

  /**
   * Install a fresh AI matte: the working mask is a COPY, so Undo/Reset and the
   * brush never touch the model output itself.
   */
  const adoptMask = (res) => {
    baseAlphaRef.current = res.baseAlpha
    maskRef.current = res.baseAlpha.slice()
    layerRef.current = createMaskLayer(maskRef.current, res.width, res.height)
    undoRef.current = []
    preStrokeRef.current = null
    strokeRectRef.current = null
    setUndoCount(0)
    setCut({ orig: res.orig, width: res.width, height: res.height })
    setModelState('ready')
    setModelIssue(null)
    setMaskVersion((v) => v + 1)
  }

  useEffect(() => {
    let alive = true
    if (!img || color === null || cut) return undefined
    ;(async () => {
      try {
        setModelState('loading')
        shownRef.current = 0
        targetRef.current = 0
        setProgress(0)
        setProgressLabel(t('studio.stageLoad'))
        const res = await cutout(img, img.naturalWidth, img.naturalHeight, color, {
          maxWidth: CUT_MAX_W,
          // the engine reports stage fractions; reportProgress eases between them
          onProgress: (f) => alive && reportProgress(f),
        })
        if (alive) adoptMask(res)
      } catch (e) {
        if (!alive) return
        // the engine could not start (offline weights, bundler cache, model
        // error). Crop + compression stay fully usable either way.
        setModelState('offline')
        setModelIssue(describeFailure(e))
      }
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, color, cut, retryNonce])

  /**
   * AI runs ONLY from here: an explicit backdrop choice. `Asli` never triggers
   * it, and neither does uploading or replacing a photo.
   */
  const pickBg = (id) => {
    setBg(id)
    if (id === 'original') {
      setBgBusy(false)
      return
    }
    if (cut) {
      setBgBusy(false)
      return
    }
    bgRevealAt.current = Date.now() + 300
    setBgBusy(true)
  }

  /**
   * The native picker fires on every move tick. The label follows instantly;
   * the heavy re-composite is gated by colourGate() (one pass per 150 ms, and
   * the final value is always committed), so dragging the wheel stays smooth.
   */
  const onCustomColor = (value) => {
    setCustomColor(value)
    if (bg !== 'custom') {
      setAppliedCustom(value)
      customGateRef.current = Date.now()
      pickBg('custom')
      return
    }
    clearTimeout(customTimerRef.current)
    customTimerRef.current = setTimeout(() => {
      customGateRef.current = Date.now()
      setAppliedCustom(value)
    }, colourGate(Date.now(), customGateRef.current))
  }

  useEffect(() => () => clearTimeout(customTimerRef.current), [])

  useEffect(() => {
    if (!bgBusy) return undefined
    if (color === null) {
      setBgBusy(false)
      return undefined
    }
    if (modelState === 'loading') return undefined // the model is still running
    const id = setTimeout(() => setBgBusy(false), Math.max(0, bgRevealAt.current - Date.now()))
    return () => clearTimeout(id)
  }, [bgBusy, color, modelState, cut])

  /* what the preview stage and the exporter both draw:
     original pixels + current mask + chosen backdrop colour */
  const base = useMemo(() => {
    if (!img) return null
    if (color === null || !cut || !layerRef.current) return img
    return compositeCanvas(cut.orig, layerRef.current.canvas, color)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, color, cut, maskVersion])

  const baseW = color === null || !cut ? img?.naturalWidth || 0 : cut.width
  const baseH = color === null || !cut ? img?.naturalHeight || 0 : cut.height
  /* the crop frame only makes sense once the composite it crops actually exists */
  const previewReady = color === null || Boolean(cut)
  /* changes only when the applied backdrop changes -> replays the swap animation */
  const colorKey = `${bg}:${color || ''}`
  const previewSrc = useMemo(() => {
    if (!base) return ''
    if (base === img) return img.src
    // small encode (~960px), not the full 2400px canvas: this runs on every colour
    // click AND every brush frame, and at full size it blocked the UI
    return previewUrl(cut.orig, layerRef.current.canvas, color)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, img, cut, color, maskVersion])

  /* ---------------- manual refinement brush ---------------- */
  const brushValue = brushMode === 'erase' ? 0 : 255

  const scheduleFrame = () => {
    if (rafRef.current) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0
      setMaskVersion((v) => v + 1)
    })
  }

  const localPoint = (e) => {
    const el = brushRef.current
    if (!el || !cut || !maskRef.current) return null
    const box = el.getBoundingClientRect()
    const p = mapPoint(box, cut.width, cut.height, e.clientX, e.clientY)
    return p && { p, box }
  }

  const dab = (from, to, box) => {
    const radius = mapRadius(box.width, cut.width, brushSize)
    const rect = paintStroke(maskRef.current, cut.width, cut.height, from, to, radius, brushValue)
    updateMaskLayer(layerRef.current, maskRef.current, cut.width, rect)
    strokeRectRef.current = unionRect(strokeRectRef.current, rect)
    scheduleFrame()
  }

  const onBrushDown = (e) => {
    const hit = localPoint(e)
    if (!hit) return
    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    // one copy per stroke, freed on pointerup: Undo only stores the stroke's
    // bounding box, not a whole mask (15 full masks would be ~57 MB)
    preStrokeRef.current = maskRef.current.slice()
    strokeRectRef.current = null
    lastRef.current = hit.p
    dab(hit.p, hit.p, hit.box)
  }

  const onBrushMove = (e) => {
    const hit = localPoint(e)
    if (hit) {
      // LOCAL coordinates inside the photo box: the ring is a child of that box,
      // so it lands exactly under the pointer at every corner and edge
      setCursorAt({ x: e.clientX - hit.box.left, y: e.clientY - hit.box.top })
      if (lastRef.current) {
        dab(lastRef.current, hit.p, hit.box)
        lastRef.current = hit.p
      }
    }
  }

  const onBrushUp = () => {
    lastRef.current = null
    const pre = preStrokeRef.current
    const rect = strokeRectRef.current
    preStrokeRef.current = null
    strokeRectRef.current = null
    if (!pre || !rect || !cut || !(rect.w > 0) || !(rect.h > 0)) return
    undoRef.current = pushUndo(undoRef.current, snapshotRegion(pre, cut.width, rect))
    setUndoCount(undoRef.current.length)
  }

  const undoStroke = () => {
    const snap = undoRef.current.pop()
    if (!snap || !maskRef.current || !cut) return
    restoreRegion(maskRef.current, cut.width, snap)
    updateMaskLayer(layerRef.current, maskRef.current, cut.width, snap)
    setUndoCount(undoRef.current.length)
    scheduleFrame()
  }

  const resetMask = () => {
    if (!baseAlphaRef.current || !maskRef.current || !cut) return
    maskRef.current.set(baseAlphaRef.current)
    updateMaskLayer(layerRef.current, maskRef.current, cut.width, { x: 0, y: 0, w: cut.width, h: cut.height })
    undoRef.current = []
    setUndoCount(0)
    scheduleFrame()
  }

  // the brush is only meaningful once a matte exists (i.e. a colour was picked)
  const brushActive = brushOn && Boolean(cut) && color !== null

  /* the brush layer IS the photo box (inset-0 of a shrink-wrapped container), so
     its rect equals the visible image and ring/stroke can never drift */
  const brushLayer = brushActive ? (
    <div
      ref={brushRef}
      className="absolute inset-0 z-30 cursor-none touch-none"
      onPointerDown={onBrushDown}
      onPointerMove={onBrushMove}
      onPointerUp={onBrushUp}
      onPointerCancel={onBrushUp}
      onPointerLeave={() => setCursorAt(null)}
      role="presentation"
    >
      {cursorAt && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-full border-2 ring-1 ring-white/80 ${
            brushMode === 'erase' ? 'border-[#2563EB] bg-[#2563EB]/15' : 'border-emerald-500 bg-emerald-500/15'
          }`}
          style={{ left: cursorAt.x - brushSize, top: cursorAt.y - brushSize, width: brushSize * 2, height: brushSize * 2 }}
        />
      )}
    </div>
  ) : null

  const aiBusy = bgBusy || modelState === 'loading'

  /* ONE indicator only, and it sits on the photo, never in the sidebar */
  const progressPill = aiBusy ? (
    <div className="pointer-events-none absolute left-1/2 top-1/2 z-40 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2.5 rounded-full bg-[#1E1E24]/85 px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg backdrop-blur-sm">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/35 border-t-white" />
      <span>{progressLabel || t('studio.preparing')}</span>
      <span className="tabular-nums text-white/70">{Math.min(100, Math.max(0, progress))}%</span>
    </div>
  ) : null

  const stageLayer = (
    <>
      {brushLayer}
      {progressPill}
    </>
  )

  /* ---------------- pipeline: background -> crop -> compression ---------------- */
  const process = async () => {
    if (!img) return
    const seq = ++runSeq.current
    setBusy(true)
    setError(null)
    try {
      let source = base
      let sw = baseW
      let sh = baseH

      if (color !== null && !cut) {
        try {
          const res = await cutout(img, img.naturalWidth, img.naturalHeight, color, { maxWidth: CUT_MAX_W })
          if (seq !== runSeq.current) return
          adoptMask(res)
          source = compositeCanvas(res.orig, layerRef.current.canvas, color)
          sw = res.width
          sh = res.height
        } catch (e) {
          if (seq !== runSeq.current) return
          // the engine is unavailable: still deliver the photo, just without the
          // backdrop swap, crop + compression keep working
          setModelState('offline')
          setModelIssue(describeFailure(e))
          source = img
          sw = img.naturalWidth
          sh = img.naturalHeight
        }
      }

      setStage(t('studio.crop'))
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (ratio === null) {
        canvas.width = Math.round(sw)
        canvas.height = Math.round(sh)
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
      } else {
        // the frame reports its own rect; before it does, fall back to the centred
        // COVER crop so the export can never stretch the whole photo into the ratio
        const r = crop || normaliseRect(centreCrop(sw, sh, ratio), sw, sh, ratio)
        canvas.width = Math.max(1, Math.round(outW))
        canvas.height = Math.max(1, Math.round(outH))
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(source, r.sx, r.sy, r.sw, r.sh, 0, 0, canvas.width, canvas.height)
      }

      setStage(t('studio.compress'))
      const mime = format === 'png' ? 'image/png' : 'image/jpeg'
      let blob
      if (mode === 'original') blob = await canvasToBlob(canvas, mime, 0.95)
      else if (mode === 'balanced') blob = await canvasToBlob(canvas, mime, 0.8)
      else {
        const found = await jpegAtTargetQuality(canvas, Math.round(targetKb * 1024))
        blob = found.blob
      }
      if (seq !== runSeq.current) return

      const name = `${(file?.name || 'photo').replace(/\.[^.]+$/, '')}_bytedoc.${format === 'png' ? 'png' : 'jpg'}`
      setResult({
        blob,
        filename: name,
        url: URL.createObjectURL(blob),
        inputBytes: file?.size || 0,
        outputBytes: blob.size,
        dims: `${canvas.width}×${canvas.height}`,
      })
      // same hand-off as Merge PDF / JPG to PDF: the file lands in Downloads
      // immediately, the completion screen then offers "Unduh Lagi"
      downloadBlob(blob, name)
    } catch (e) {
      if (seq === runSeq.current) setError(String(e?.message || e))
    } finally {
      if (seq === runSeq.current) {
        setBusy(false)
        setStage('')
      }
    }
  }

  const startOver = () => {
    if (result?.url) URL.revokeObjectURL(result.url)
    setResult(null)
  }

  const newPhoto = () => {
    runSeq.current += 1
    if (result?.url) URL.revokeObjectURL(result.url)
    setResult(null)
    setFile(null)
    setImg(null)
    setCut(null)
    setCrop(null)
    setError(null)
    clearMask()
  }

  /* ---------------- 1 · empty / upload state ---------------- */
  if (!img) {
    return (
      <div className="custom-red-scroll flex h-full min-h-0 w-full max-w-full flex-col items-center overflow-y-auto overflow-x-hidden px-4 pt-10 text-center">
        <h1 className="text-center text-[38px] font-bold leading-tight tracking-[-0.02em] text-[#33333B] md:text-[42px]">{t('studio.title')}</h1>
        <p className="mx-auto mt-4 mb-6 w-full max-w-[1180px] px-6 text-center text-[19px] font-normal leading-snug text-[#47474F] md:px-0 md:text-[21px]">
          {t('studio.heroSub')}
        </p>

        <div className="mt-6 flex items-start justify-center gap-3">
          {/* invisible twin of the Drive circle: keeps "Select Photo" exactly on the
              page centre line while the Drive button still sits to its right */}
          <span className="h-11 w-11 shrink-0" aria-hidden="true" />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="btn-brand flex h-[76px] min-w-[310px] cursor-pointer items-center justify-center gap-3 rounded-xl px-10 text-[22px] font-bold tracking-tight sm:min-w-[330px]"
          >
            {t('studio.select')}
          </button>
          {/* same Google Drive circle the PDF tools show, deliberately inert here too */}
          <DrivePickButton size="lg" />
        </div>

        <p className="mt-5 text-[14px] text-[#5E5E66]">{t('studio.drop')}</p>

        {error && <p className="mt-6 max-w-xl text-sm text-rose-700">{error}</p>}

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            acceptFile(e.target.files)
            e.target.value = ''
          }}
        />
        {busy && <BusyOverlay title={t('studio.busy')} detail={stage} />}
      </div>
    )
  }

  /* ---------------- 4 · download screen ---------------- */
  if (result) {
    return (
      <div className="custom-red-scroll flex h-full min-h-0 w-full max-w-full flex-col items-center overflow-y-auto overflow-x-hidden bg-[#F3F4F6] px-4 pb-16 pt-12">
        <h2 className="text-center text-[32px] font-extrabold tracking-tight text-[#33333B] sm:text-[38px]">{t('done.photo-studio')}</h2>

        <img src={result.url} alt="" className="mt-8 max-h-[46vh] rounded-xl border border-gray-200 bg-white object-contain shadow-lg" />

        {/* same four actions as every other tool: Back / Download / Drive / Delete */}
        <div className="mt-8 flex items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={startOver}
            title={t('ui.backToEditor')}
            aria-label={t('ui.backToEditor')}
            className="group relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#33333B] text-white shadow-md transition-colors hover:bg-[#1E1E24]"
          >
            <ArrowLeft size={20} />
          </button>

          <button
            type="button"
            onClick={() => downloadBlob(result.blob, result.filename)}
            className="btn-brand flex min-w-[290px] items-center justify-center gap-3 rounded-xl px-9 py-5 text-[22px] font-bold sm:min-w-[330px]"
          >
            <Download size={22} />
            {t('studio.done')}
          </button>

          <div className="flex shrink-0 items-center gap-2">
            <DrivePickButton />
            <button
              type="button"
              onClick={() => expiry.setOpen(true)}
              title={t('ui.deleteFile')}
              aria-label={t('ui.deleteFile')}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E5322D] text-white shadow-md transition-colors hover:bg-[#D12824]"
            >
              <Trash2 size={17} />
            </button>
          </div>
        </div>

        <FileExpiryModal
          open={expiry.open}
          seconds={expiry.seconds}
          onClose={() => expiry.setOpen(false)}
          onDeleteNow={() => {
            expiry.setOpen(false)
            newPhoto()
          }}
        />
      </div>
    )
  }

  /* ---------------- 2 + 3 · the editor ---------------- */
  return (
    <div className="relative flex min-h-0 w-full max-w-full flex-col lg:min-h-0 lg:flex-1 lg:flex-row lg:overflow-hidden">
      {/* left: live preview stage */}
      <section className="relative flex min-h-[60vh] w-full flex-1 flex-col items-center justify-center bg-[#F3F4F6] p-6 lg:h-full lg:min-h-0 lg:min-w-0">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="absolute right-4 top-4 z-20 flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-[13px] font-bold text-[#1E1E24] shadow-sm transition-colors hover:border-[#33333B]"
        >
          <ImageIcon size={16} />
          {t('studio.changePhoto')}
        </button>

        <div className="relative flex h-full w-full items-center justify-center">
          {ratio === null || !previewReady ? (
            <div className={`relative inline-block leading-none ${brushActive ? 'cursor-none' : ''}`}>
              <img
                key={colorKey}
                src={previewSrc}
                alt=""
                className="bg-swap block h-auto max-h-[calc(100vh-140px)] w-auto max-w-full rounded-lg shadow-[0_10px_34px_rgba(15,23,42,0.16)]"
              />
              {stageLayer}
            </div>
          ) : (
            <CropFrame
              src={previewSrc}
              swapKey={colorKey}
              sourceW={baseW}
              sourceH={baseH}
              ratio={ratio}
              onChange={setCrop}
              alt={t('studio.dragHint')}
              interactive={!brushActive}
              overlay={stageLayer}
            />
          )}
        </div>

        {error && <p className="absolute bottom-4 left-1/2 max-w-md -translate-x-1/2 text-center text-xs text-rose-700">{error}</p>}

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            acceptFile(e.target.files)
            e.target.value = ''
          }}
        />
      </section>

      {/* right: options sidebar */}
      <aside className="tool-sidebar relative flex w-full shrink-0 flex-col border-t border-gray-200 bg-white lg:h-full lg:w-[400px] lg:border-l lg:border-t-0 xl:w-[440px]">
        <div className="shrink-0 border-b border-gray-200 px-7 py-6 text-center text-[26px] font-bold text-[#33333B]">{t('studio.title')}</div>

        <div className="custom-red-scroll min-h-0 flex-1 space-y-7 overflow-y-auto overflow-x-hidden px-7 py-6">
          {/* BLOCK 1, background */}
          <div>
            {/* no AI status text here at all: progress lives on the photo only */}
            <BlockTitle step="1" title={t('studio.background')} />
            <div className="grid grid-cols-4 gap-2">
              {BACKDROPS.map((b) => (
                <Choice key={b.id} active={bg === b.id} onClick={() => pickBg(b.id)}>
                  {t(b.key)}
                </Choice>
              ))}
            </div>
            {/* plain div: only the round swatch opens the picker, the text does nothing */}
            <div className="mt-3 flex items-center gap-3">
              <span
                className="relative h-8 w-8 shrink-0 cursor-pointer overflow-hidden rounded-full ring-1 ring-gray-300"
                style={{ background: customColor }}
              >
                <input
                  type="color"
                  value={customColor}
                  onChange={(e) => onCustomColor(e.target.value)}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  aria-label={t('studio.customColor')}
                />
              </span>
              <span className={`text-[13px] font-semibold ${bg === 'custom' ? 'text-[#2563EB]' : 'text-slate-500'}`}>
                {t('studio.customColor')} <span className="tabular-nums text-slate-400">{customColor.toUpperCase()}</span>
              </span>
            </div>

            {modelState === 'offline' && (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-relaxed text-amber-900">
                <p>{modelIssue?.networkish ? t('studio.offline') : t('studio.cutFailed')}</p>
                {/* the real reason, so a bundler/model error is not blamed on the network */}
                {modelIssue && (
                  <p className="mt-1.5 break-words font-mono text-[10px] leading-snug text-amber-800/80">{modelIssue.message}</p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setModelState('idle')
                    setModelIssue(null)
                    setCut(null)
                    setRetryNonce((n) => n + 1)
                  }}
                  className="mt-2 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-bold text-amber-900 transition-colors hover:bg-amber-100"
                >
                  {t('studio.retry')}
                </button>
              </div>
            )}
            {/* manual refinement, only useful once a backdrop colour is applied */}
            {color !== null && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setBrushOn((v) => !v)
                    setCursorAt(null)
                  }}
                  aria-pressed={brushOn}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-[12px] font-bold transition-colors ${
                    brushOn ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]' : 'border-gray-200 bg-white text-slate-600 hover:border-[#33333B]'
                  }`}
                >
                  <Brush size={14} />
                  {t('studio.refineToggle')}
                </button>

                {brushOn && (
                  <div className="mt-3 space-y-3 rounded-xl border border-gray-200 bg-slate-50/70 p-3">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setBrushMode('erase')}
                        aria-pressed={brushMode === 'erase'}
                        className={`rounded-lg border px-2 py-2 text-[12px] font-bold transition-colors ${
                          brushMode === 'erase' ? 'border-[#2563EB] bg-[#2563EB] text-white' : 'border-gray-200 bg-white text-slate-600 hover:border-[#33333B]'
                        }`}
                      >
                        {t('studio.brushErase')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setBrushMode('restore')}
                        aria-pressed={brushMode === 'restore'}
                        className={`rounded-lg border px-2 py-2 text-[12px] font-bold transition-colors ${
                          brushMode === 'restore' ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-gray-200 bg-white text-slate-600 hover:border-[#33333B]'
                        }`}
                      >
                        {t('studio.brushRestore')}
                      </button>
                    </div>

                    <label className="block">
                      <span className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {t('studio.brushSize')}
                        <span className="tabular-nums text-slate-400">{brushSize}px</span>
                      </span>
                      <input
                        type="range"
                        min="10"
                        max="64"
                        step="1"
                        value={brushSize}
                        onChange={(e) => setBrushSize(Number(e.target.value))}
                        className="mt-1.5 h-1 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-[#2563EB]"
                        aria-label={t('studio.brushSize')}
                      />
                    </label>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={undoStroke}
                        disabled={undoCount === 0}
                        className="flex-1 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-[12px] font-bold text-[#1E1E24] transition-colors hover:border-[#33333B] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Undo{undoCount > 0 ? ` (${undoCount})` : ''}
                      </button>
                      <button
                        type="button"
                        onClick={resetMask}
                        className="flex-1 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-[12px] font-bold text-[#1E1E24] transition-colors hover:border-[#33333B]"
                      >
                        {t('studio.resetMask')}
                      </button>
                    </div>

                    <p className="text-[11px] leading-relaxed text-slate-500">{t('studio.brushHint')}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* BLOCK 2, crop & resize */}
          <div>
            <BlockTitle step="2" title={t('studio.crop')} note={ratio === null ? null : `${outW}×${outH}px`} />
            <div className="grid grid-cols-2 gap-2">
              <Choice active={size === 'original'} onClick={() => setSize('original')}>
                {t('studio.original')}
              </Choice>
              {SIZES.map((s) => (
                <Choice key={s.id} active={size === s.id} onClick={() => setSize(s.id)}>
                  {s.id.replace('x', '×')} cm
                </Choice>
              ))}
              <Choice active={size === 'custom'} onClick={() => setSize('custom')}>
                {t('studio.customSize')}
              </Choice>
            </div>
            {size === 'custom' && (
              <div className="mt-3 flex items-end gap-3">
                {[
                  ['w', t('studio.width')],
                  ['h', t('studio.height')],
                ].map(([k, label]) => (
                  <label key={k} className="flex-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {label}
                    <input
                      type="number"
                      min="40"
                      max="4000"
                      value={customSize[k]}
                      onChange={(e) => setCustomSize((c) => ({ ...c, [k]: Math.max(40, Math.min(4000, Number(e.target.value) || 0)) }))}
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-[14px] font-semibold text-[#1E1E24] outline-none focus:border-[#2563EB]"
                    />
                  </label>
                ))}
                <span className="pb-2.5 text-[11px] text-slate-400">px</span>
              </div>
            )}
          </div>

          {/* BLOCK 3, compression & format */}
          <div>
            <BlockTitle step="3" title={t('studio.compress')} />
            <div className="flex flex-col gap-2">
              <Choice active={mode === 'original'} onClick={() => setMode('original')}>
                {t('studio.compressOff')}
              </Choice>
              <Choice active={mode === 'balanced'} onClick={() => setMode('balanced')}>
                {t('studio.compressBalanced')}
              </Choice>
              <Choice active={mode === 'target'} onClick={() => setMode('target')}>
                {t('studio.compressTarget')}
              </Choice>
            </div>

            {mode === 'target' && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {TARGETS.map((kb) => (
                  <button
                    key={kb}
                    type="button"
                    onClick={() => setTargetKb(kb)}
                    className={`rounded-full border px-3 py-1.5 text-[12px] font-bold transition-colors ${
                      targetKb === kb ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]' : 'border-gray-200 text-slate-600 hover:border-[#33333B]'
                    }`}
                  >
                    &lt; {kb} KB
                  </button>
                ))}
                <input
                  type="number"
                  min="20"
                  max="5000"
                  value={targetKb}
                  onChange={(e) => setTargetKb(Math.max(20, Math.min(5000, Number(e.target.value) || 0)))}
                  className="w-24 rounded-lg border border-gray-300 px-3 py-1.5 text-[12px] font-semibold text-[#1E1E24] outline-none focus:border-[#2563EB]"
                  aria-label={t('studio.customKb')}
                />
                <p className="w-full text-[11px] leading-relaxed text-slate-400">{t('studio.formatNote')}</p>
              </div>
            )}

            <div className="mt-4 flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{t('studio.format')}</span>
              {['jpg', 'png'].map((f) => (
                <button
                  key={f}
                  type="button"
                  disabled={mode === 'target' && f === 'png'}
                  onClick={() => setFormat(f)}
                  className={`rounded-lg border px-3 py-1.5 text-[12px] font-bold uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    format === f ? 'border-[#2563EB] bg-[#2563EB] text-white' : 'border-gray-200 text-slate-600 hover:border-[#33333B]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="shrink-0 border-t border-gray-100 bg-white p-6">
          <button
            type="button"
            onClick={process}
            disabled={busy || modelState === 'loading'}
            className="btn-brand flex w-full items-center justify-center gap-3 rounded-xl px-6 py-5 text-[20px] font-bold"
          >
            <Upload size={20} />
            {t('studio.done')}
          </button>
        </div>
      </aside>

      {busy && <BusyOverlay title={t('studio.busy')} detail={stage} />}
    </div>
  )
}
