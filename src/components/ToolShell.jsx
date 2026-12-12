import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, ArrowLeftCircle, ArrowRightCircle, ChevronRight, Download, Trash2 } from 'lucide-react'
import logoUrl from '../assets/logo.png'
import { getTool, toolsByIds, uploadCopy } from '../lib/registry.jsx'
import { toolHref } from '../lib/routes.js'
import { filterByAccept } from '../lib/files.js'
import { useT } from '../lib/i18n.js'
import { setDownloadStage, useFileExpiry } from '../lib/uiState.js'
import AddFilesDial from './AddFilesDial.jsx'
import DrivePickButton from './DrivePickButton.jsx'
import FileExpiryModal from './FileExpiryModal.jsx'
import ToolBadge from './ToolBadge.jsx'

/** Quick actions under "Continue to…" (the active tool is filtered out). */
const QUICK_LINKS = ['compress-pdf', 'merge-pdf', 'split-pdf', 'watermark-pdf', 'rotate-pdf', 'redact-pdf', 'powerpoint-to-pdf', 'pdf-to-word', 'pdf-to-powerpoint', 'pdf-to-excel']

/** Download button label follows the artefact, in the active language. */
function downloadKey(filename) {
  const n = String(filename || '').toLowerCase()
  if (n.endsWith('.pdf')) return 'ui.downloadPdf'
  if (n.endsWith('.zip')) return 'ui.downloadZip'
  if (/\.(jpg|jpeg|png|webp)$/.test(n)) return 'ui.downloadImage'
  return 'ui.downloadFile'
}

/** Stage-1 headings; anything missing falls back to the tool's own name. */
const BUSY_TITLE = {
  'jpg-to-pdf': 'Converting images to PDF…',
  'word-to-pdf': 'Converting Word to PDF…',
  'excel-to-pdf': 'Converting Excel to PDF…',
  'html-to-pdf': 'Converting HTML to PDF…',
  'pdf-to-jpg': 'Converting PDF to images…',
  'pdf-to-markdown': 'Converting PDF to Markdown…',
  'powerpoint-to-pdf': 'Converting your slides to PDF…',
  'pdf-to-word': 'Building your Word document…',
  'pdf-to-powerpoint': 'Building your presentation…',
  'pdf-to-excel': 'Building your spreadsheet…',
  'merge-pdf': 'Merging PDF files…',
  'split-pdf': 'Splitting your PDF…',
  'compress-pdf': 'Compressing PDF…',
  'compress-image': 'Compressing images…',
  'repair-pdf': 'Repairing your PDF…',
  'ocr-pdf': 'Reading text with OCR…',
  'remove-pages': 'Removing pages…',
  'extract-pages': 'Extracting pages…',
  'organize-pdf': 'Reorganising your PDF…',
  'scan-to-pdf': 'Building your PDF…',
  'rotate-pdf': 'Rotating pages…',
  'page-numbers': 'Adding page numbers…',
  'watermark-pdf': 'Adding your watermark…',
  'crop-pdf': 'Cropping pages…',
  'sign-pdf': 'Applying your signature…',
  'protect-pdf': 'Encrypting your PDF…',
  'unlock-pdf': 'Unlocking your PDF…',
  'redact-pdf': 'Redacting your PDF…',
  'compare-pdf': 'Comparing both PDFs…',
  'change-background': 'Cutting out the background…',
  'formal-photo-crop': 'Cropping your photo…',
}

/* Stage-2 headings now live in the dictionary (done.<toolId>) so the completion
   screen is bilingual like the rest of the app. */

/** Tooltip that only appears while the pointer is directly on its own button. */
function RoundTip({ children }) {
  return (
    <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
      {children}
      <span className="absolute left-1/2 top-full h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-slate-900" />
    </span>
  )
}

/** Stage 1, full-screen white "Converting…" view. */
function ProcessingOverlay({ title, progress, detail }) {
  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white px-6 text-center">
      {/* the logo asset already carries the ByteDoc wordmark */}
      <img src={logoUrl} alt="ByteDoc" className="mb-10 h-16 w-auto object-contain" />
      <h2 className="mb-10 text-[26px] font-bold text-[#33333B] sm:text-[32px]">{title}</h2>
      <div
        className="h-20 w-20 animate-spin rounded-full border-[5px] border-gray-200 border-t-[#2563EB]"
        role="status"
        aria-live="polite"
        aria-label="Processing"
      />
      {progress != null && <p className="mt-6 text-sm font-semibold tabular-nums text-slate-500">{Math.round(progress * 100)}%</p>}
      {detail && <p className="mt-2 max-w-md text-sm text-slate-400">{detail}</p>}
    </div>
  )
}

/**
 * iLovePDF-style tool workspace.
 *
 * Flow:
 *  1. Open tool, no file yet  -> clean OPEN screen (big title + red Select button + Drive circle).
 *     No dashed box, no card. The whole window accepts drag-and-drop.
 *  2. Files loaded            -> 2-column split workspace (grey stage + white options sidebar),
 *     floating "+" speed-dial, sticky pulsing CTA.
 *  3. All files removed again -> stays in the split workspace (badge 0) and the sidebar is
 *     covered by the dark "No file selected." overlay instead of resetting to step 1.
 *
 * Props:
 * - toolId, files/onFiles/onClear
 * - children        stage content while files are loaded
 * - panel           sidebar controls (pass `null`/`false` while empty, the sidebar still
 *                   renders so the disabled overlay can cover it)
 * - panelTitle      sidebar heading (defaults to the localised tool name)
 * - cta             { label, onClick, disabled, hint } -> sticky bottom action button
 * - busy/progress/progressLabel/error/result
 * - hideDial        opt out of the floating "+" speed-dial
 * - sort            { dir: 'asc'|'desc', onToggle() } -> circular A-Z button under the "+"
 * - busyTitle/doneTitle  override the stage-1 / stage-2 headings for this tool
 */
export default function ToolShell({
  toolId,
  files,
  onFiles,
  onClear,
  children,
  panel,
  panelTitle,
  cta,
  busy = false,
  progress = null,
  progressLabel,
  error,
  result,
  hideDial = false,
  sort = null,
  busyTitle = null,
  doneTitle = null,
}) {
  const tool = getTool(toolId)
  const { t, lang, hero, toolName } = useT()
  /* iLovePDF-style opening screen in the active language: dictionary first,
     registry English as the fallback */
  const copy = { ...uploadCopy(tool), ...hero(toolId, tool) }

  const [resetKey, setResetKey] = useState(0)
  const [dialError, setDialError] = useState(null)
  const [loadedOnce, setLoadedOnce] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const inputRef = useRef(null)
  const dragDepth = useRef(0)
  // stage-1 -> stage-2 hand-off: hold the spinner, auto-download once, allow "back to editor"
  const [backToEditor, setBackToEditor] = useState(false)
  const downloadedFor = useRef(null)

  const shownError = error || dialError
  const hasFiles = Array.isArray(files) && files.length > 0
  const fileDriven = Array.isArray(files)
  // The open landing only shows before the FIRST file ever arrives in this session.
  const showInitial = fileDriven && !hasFiles && !loadedOnce
  const inWorkspace = fileDriven && !showInitial
  const emptyWorkspace = inWorkspace && !hasFiles
  const hasSidebarSlot = panel !== undefined || Boolean(cta)

  /* completion screen = download stage: header drops its red active state, and
     the 01:59:59 availability window starts ticking */
  const isDownloadStage = Boolean(result) && !backToEditor
  /* the callback is only read when the timer fires, so handleReset (declared
     below) is safe here, passing the binding itself would hit the TDZ */
  const expiry = useFileExpiry(isDownloadStage, () => handleReset())

  useEffect(() => {
    setDownloadStage(isDownloadStage)
  }, [isDownloadStage])

  /* leaving this tool at any point must not leave the header muted */
  useEffect(() => () => setDownloadStage(false), [])

  const emitFiles = (list) => {
    const picked = filterByAccept(list, tool?.accept)
    if (!picked.length) return
    setLoadedOnce(true)
    setDialError(null)
    onFiles?.(picked)
  }

  const handleReset = () => {
    setResetKey((k) => k + 1)
    onClear?.()
  }

  /* ---- whole-window drag & drop on the open screen / empty stage ---- */
  useEffect(() => {
    if (result) return
    if (!fileDriven || (!showInitial && !emptyWorkspace) || !onFiles) return

    const accepts = (e) => Array.from(e.dataTransfer?.types || []).includes('Files')

    const onEnter = (e) => {
      if (!accepts(e)) return
      e.preventDefault()
      dragDepth.current += 1
      setDragActive(true)
    }
    const onOver = (e) => {
      if (!accepts(e)) return
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
    }
    const onLeave = (e) => {
      e.preventDefault()
      dragDepth.current = Math.max(0, dragDepth.current - 1)
      if (dragDepth.current === 0) setDragActive(false)
    }
    const onDrop = (e) => {
      if (!accepts(e)) return
      e.preventDefault()
      dragDepth.current = 0
      setDragActive(false)
      emitFiles(e.dataTransfer.files)
    }

    window.addEventListener('dragenter', onEnter)
    window.addEventListener('dragover', onOver)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onEnter)
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('drop', onDrop)
      dragDepth.current = 0
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, fileDriven, showInitial, emptyWorkspace, onFiles, tool?.accept])

  /* ---- stage 2 hand-off: reveal + auto-download the moment the blob exists ---- */
  useEffect(() => {
    if (!result || downloadedFor.current === result) return undefined
    downloadedFor.current = result
    setBackToEditor(false)
    downloadResult()
    return undefined
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result])

  const downloadResult = () => {
    if (result.onDownload) return result.onDownload()
    if (!result.blob) return
    const url = URL.createObjectURL(result.blob)
    const a = document.createElement('a')
    a.href = url
    a.download = result.filename || 'bytedoc-output'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  /* one artefact out of a multi-file job */
  const downloadOne = (file) => {
    if (file.onDownload) return file.onDownload()
    if (!file.blob) return
    const url = URL.createObjectURL(file.blob)
    const a = document.createElement('a')
    a.href = url
    a.download = file.filename
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  const resetAll = () => {
    downloadedFor.current = null
    setBackToEditor(false)
    setLoadedOnce(false) // go back to the clean initial upload screen
    handleReset()
  }

  const busyText = busyTitle || BUSY_TITLE[toolId] || `${tool?.name || 'ByteDoc'}…`
  /* heading: explicit prop wins, then the per-tool dictionary key, then generic */
  const doneKey = t(`done.${toolId}`)
  const doneText = doneTitle || (doneKey === `done.${toolId}` ? t('done.fallback') : doneKey)
  const quickTools = toolsByIds(QUICK_LINKS).filter((t) => t.id !== toolId)
  const overlay = busy && <ProcessingOverlay title={busyText} progress={progress} detail={progressLabel} />

  /* ---------------- stage 2 · completion screen ----------------
     iLovePDF keeps this page to three things only: the heading, the action
     row (Back / Download / Drive / Delete) and the "Continue to…" card.
     No size summary, no note line in between. */
  if (result && !backToEditor) {
    return (
      <div className="custom-red-scroll flex h-full min-h-0 w-full max-w-full flex-col items-center overflow-y-auto overflow-x-hidden bg-[#F3F4F6] px-4 pb-16 pt-12">
        <h2 className="text-center text-[32px] font-extrabold tracking-tight text-[#33333B] sm:text-[38px]">{doneText}</h2>

        <div className="mt-8 flex items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={resetAll}
            title={t('ui.backToEditor')}
            aria-label={t('ui.backToEditor')}
            className="group relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#33333B] text-white shadow-md transition-colors hover:bg-[#1E1E24]"
          >
            <ArrowLeft size={20} />
            <RoundTip>{t('ui.backToEditor')}</RoundTip>
          </button>

          <button
            type="button"
            onClick={downloadResult}
            className="btn-brand flex min-w-[290px] items-center justify-center gap-3 rounded-xl px-9 py-5 text-[22px] font-bold sm:min-w-[330px]"
          >
            <Download size={22} />
            {t(downloadKey(result.filename))}
          </button>

          <div className="flex shrink-0 items-center gap-2">
            <DrivePickButton tooltip={t('ui.saveDrive')} />
            <button
              type="button"
              onClick={() => expiry.setOpen(true)}
              title={t('ui.deleteFile')}
              aria-label={t('ui.deleteFile')}
              className="group relative flex h-10 w-10 items-center justify-center rounded-full bg-[#E5322D] text-white shadow-md transition-colors hover:bg-[#D12824]"
            >
              <Trash2 size={17} />
              <RoundTip>{t('ui.deleteFile')}</RoundTip>
            </button>
          </div>
        </div>

        {/* when a job produced several artefacts, the zip is the main button and
            each file stays downloadable on its own line */}
        {result.files?.length > 1 && (
          <ul className="custom-red-scroll mt-8 max-h-64 w-full max-w-2xl space-y-2 overflow-y-auto">
            {result.files.map((f) => (
              <li
                key={f.filename}
                className="flex items-center justify-between gap-4 rounded-xl border border-gray-200/80 bg-white px-4 py-3 shadow-sm"
              >
                <span className="min-w-0 truncate text-[14px] font-medium text-[#334155]" title={f.filename}>
                  {f.filename}
                </span>
                <button
                  type="button"
                  onClick={() => downloadOne(f)}
                  className="shrink-0 rounded-lg border border-gray-200 px-3 py-1.5 text-[13px] font-semibold text-slate-600 transition-colors hover:border-[#2563EB] hover:text-[#2563EB]"
                >
                  {t(downloadKey(f.filename))}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-10 w-full max-w-3xl rounded-2xl border border-gray-200/70 bg-white p-7 shadow-[0_4px_20px_rgba(0,0,0,0.05)] sm:p-8">
          <h3 className="mb-5 text-lg font-bold text-[#33333B]">{t('ui.continueTo')}</h3>
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-3">
            {quickTools.map((qt) => (
              <Link key={qt.id} to={toolHref(qt, lang)} className="group flex items-center gap-3 rounded-lg px-1 py-1.5">
                <ToolBadge tool={qt} size={15} box="h-7 w-7 rounded-md" />
                <span className="whitespace-nowrap text-[15px] font-semibold text-[#1E1E24]">{toolName(qt)}</span>
                <ChevronRight size={18} className="ml-auto shrink-0 text-slate-400 transition-colors group-hover:text-[#2563EB]" />
              </Link>
            ))}
          </div>
          <div className="mt-6 flex justify-end">
            <Link to="/" className="text-sm font-semibold text-[#33333B] underline transition-colors hover:text-[#2563EB]">
              {t('ui.seeMore')}
            </Link>
          </div>
        </div>
        <FileExpiryModal
          open={expiry.open}
          seconds={expiry.seconds}
          onClose={() => expiry.setOpen(false)}
          onDeleteNow={() => {
            expiry.setOpen(false)
            resetAll()
          }}
        />
      </div>
    )
  }

  /* ---------------- 1 · open initial screen (no dropzone box) ---------------- */
  if (showInitial) {
    return (
      <div className="custom-red-scroll flex h-full min-h-0 w-full max-w-full flex-col items-center overflow-y-auto overflow-x-hidden px-4 pt-10 text-center">
        <h1 className="text-center text-[38px] font-bold leading-tight tracking-[-0.02em] text-[#33333B] md:text-[42px]">{copy.heroTitle}</h1>
        {copy.heroSub && (
          <p className="mx-auto mt-4 mb-6 w-full max-w-[1180px] px-6 text-center text-[19px] font-normal leading-snug text-[#47474F] md:px-0 md:text-[21px]">{copy.heroSub}</p>
        )}

        <div className="mt-6 flex items-start justify-center gap-3">
          {/* invisible twin of the Drive circle: the red button stays exactly on the
              same centre line as the title and subtitle, like the reference */}
          <span className="h-11 w-11 shrink-0" aria-hidden="true" />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="btn-brand flex h-[76px] min-w-[310px] cursor-pointer items-center justify-center gap-3 rounded-xl px-10 text-[22px] font-bold tracking-tight sm:min-w-[330px]"
          >
            {copy.selectLabel}
          </button>
          <DrivePickButton size="lg" onFiles={(fs) => emitFiles(fs)} onError={setDialError} />
        </div>

        <p className="mt-5 text-[14px] text-[#5E5E66]">{copy.dropHint}</p>

        {shownError && (
          <div className="mt-6 flex max-w-2xl items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-left text-sm text-rose-800">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-rose-600" />
            <div>
              <div className="font-bold">Something went wrong</div>
              <div className="mt-0.5 break-words">{String(shownError?.message || shownError)}</div>
            </div>
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept={tool?.accept || undefined}
          multiple={Boolean(tool?.multiple)}
          className="hidden"
          onChange={(e) => {
            emitFiles(e.target.files)
            e.target.value = ''
          }}
        />
        {overlay}
        {dragActive && <DragVeil />}
      </div>
    )
  }

  /* ---------------- 2/3 · split workspace ---------------- */
  return (
    /* fill <main> by FLEX, not by height:100%, a percentage here resolved to
       "auto" in some cases and the whole workspace collapsed to the stage's
       60vh floor, which is why the sidebar ended halfway down the screen */
    <div className="relative flex min-h-0 w-full max-w-full flex-col lg:min-h-0 lg:flex-1 lg:flex-row lg:overflow-hidden">
      {/* stage: the section is the fixed positioning context, its child scrolls independently
          so the floating "+" / A-Z dial stays in view while the card grid scrolls */}
      <section className="relative flex min-h-[60vh] w-full flex-1 flex-col bg-[#F3F4F6] lg:min-h-0 lg:min-w-0">
        <div className="custom-red-scroll flex h-full min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-6 pb-12 pt-12 lg:px-8">
          <div key={resetKey} className="flex flex-1 flex-col justify-start">
            {emptyWorkspace ? (
              <div className="flex flex-col items-center gap-4 pt-12 text-center">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="btn-brand min-w-[260px] rounded-xl px-8 py-5 text-lg font-bold"
                >
                  {copy.selectLabel}
                </button>
                <p className="text-sm text-slate-500">{copy.dropHint}</p>
              </div>
            ) : (
              children
            )}
          </div>

          {shownError && (
            <div className="mb-6 mt-4 flex shrink-0 items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-rose-600" />
              <div>
                <div className="font-bold">Something went wrong</div>
                <div className="mt-0.5 break-words">{String(shownError?.message || shownError)}</div>
              </div>
            </div>
          )}
        </div>

        {fileDriven && !hideDial && onFiles && (
          <AddFilesDial
            accept={tool?.accept}
            multiple={Boolean(tool?.multiple)}
            count={files.length}
            sort={sort}
            onFiles={(fs) => {
              setLoadedOnce(true)
              setDialError(null)
              onFiles(fs)
            }}
            onError={setDialError}
          />
        )}

        <input
          ref={inputRef}
          type="file"
          accept={tool?.accept || undefined}
          multiple={Boolean(tool?.multiple)}
          className="hidden"
          onChange={(e) => {
            emitFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </section>

      {/* options sidebar */}
      {hasSidebarSlot && (
        <aside className="tool-sidebar relative flex w-full shrink-0 flex-col border-t border-gray-200 bg-white lg:h-full lg:w-[400px] lg:border-l lg:border-t-0 xl:w-[440px] 2xl:w-[480px]">
          <div className={`flex h-full min-h-0 flex-1 flex-col ${emptyWorkspace ? 'opacity-40 pointer-events-none' : ''}`}>
            {/* ONE scroll lane for the whole column, so the thin red ruler starts right under the
                header (level with the title) like the reference; the title stays pinned via sticky */}
            <div className="custom-red-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
            <div className="sticky top-0 z-10 border-b border-gray-200 bg-white px-4 py-7 text-center text-[30px] font-bold text-[#33333B]">
              {panelTitle || toolName(tool)}
            </div>
              <div className="space-y-7 px-8 py-7">{panel}</div>
            </div>
            {cta && (
              <div className="shrink-0 border-t border-gray-100 bg-white p-6">
                <button
                  type="button"
                  disabled={emptyWorkspace || cta.disabled || busy}
                  onClick={cta.onClick}
                  className={`flex w-full items-center justify-center gap-3 rounded-xl px-6 py-5 text-[22px] font-bold text-white transition-colors ${
                  emptyWorkspace || cta.disabled || busy
                    ? 'cursor-not-allowed bg-blue-200/80 text-white shadow-none'
                    : 'btn-brand cta-halo cursor-pointer font-bold'
                  }`}
                >
                  {cta.label}
                  <ArrowRightCircle size={24} className="h-6 w-6" />
                </button>
                {cta.hint && <p className="mt-2.5 text-center text-[11px] leading-relaxed text-slate-400">{cta.hint}</p>}
              </div>
            )}
          </div>

          {emptyWorkspace && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#595959]/85 px-6 text-center text-white backdrop-blur-[1px]">
              <p className="mb-5 text-base font-medium">No file selected.</p>
              <ArrowLeftCircle size={56} className="mb-5 h-14 w-14 text-white" aria-hidden="true" />
              <p className="text-base font-medium">Please add a file to activate options</p>
            </div>
          )}
        </aside>
      )}

      {overlay}
      {dragActive && <DragVeil />}
    </div>
  )
}

/** Screen-edge highlight while a file is being dragged over the window. */
function DragVeil() {
  return (
    <div className="pointer-events-none fixed inset-0 z-[60]">
      <div className="absolute inset-0 border-4 border-crimson-500/70 bg-crimson-500/5" />
      <div className="absolute left-1/2 top-8 -translate-x-1/2 rounded-full bg-ink-900/85 px-5 py-2 text-sm font-bold text-white shadow-lg">
        Drop the file to add it
      </div>
    </div>
  )
}
