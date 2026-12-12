import { useRef, useState } from 'react'
import { ArrowDownAZ, ArrowUpZA, Monitor, Plus } from 'lucide-react'
import DrivePickButton from './DrivePickButton.jsx'
import { useT } from '../lib/i18n.js'

/**
 * Tooltip that is ONLY visible while the pointer sits directly on its own button
 * (group-hover), never automatically when the dial expands.
 */
function HoverTip({ children }) {
  return (
    <span className="pointer-events-none absolute right-full top-1/2 mr-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
      {children}
      <span className="absolute -right-1 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rotate-45 bg-slate-900" />
    </span>
  )
}

/**
 * Floating "+" speed-dial for the file stage (iLovePDF style).
 * Props:
 *  - accept, multiple, count, onFiles(File[]), onError(Error)
 *  - sort = { dir: 'asc' | 'desc', onToggle() }  -> circular A-Z button, rendered LAST
 *    inside the expanding dial (below Google Drive) so it shares the open/close animation
 * Behaviour:
 *  - clicking the red "+" opens the device file picker immediately (no sub-click needed)
 *  - hovering the container expands the sub-buttons; each tooltip appears only on direct hover
 *  - the Google Drive circle stays visible but is inert (see DrivePickButton)
 * multiple=true  -> "Add more files" (appends)
 * multiple=false -> "Replace file" (the tool's own onFiles receives exactly 1 file)
 */
export default function AddFilesDial({ accept, multiple = true, count = 0, onFiles, onError, sort }) {
  const { t } = useT()
  const addLabel = multiple ? t('ui.addMore') : t('ui.replaceFile')
  const [open, setOpen] = useState(false)
  const inputRef = useRef(null)
  const closeTimer = useRef(null)

  const show = () => {
    clearTimeout(closeTimer.current)
    setOpen(true)
  }
  const hide = () => {
    clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => setOpen(false), 140)
  }

  const emit = (files) => {
    if (!files.length) return
    onFiles(multiple ? files : files.slice(0, 1))
  }

  const pickFromComputer = () => inputRef.current?.click()
  const SortIcon = sort?.dir === 'desc' ? ArrowUpZA : ArrowDownAZ
  const showSort = Boolean(sort?.onToggle) && (multiple ? count >= 2 : false)

  return (
    <>
      <div
        className="absolute right-7 top-6 z-20 flex flex-col items-center gap-3"
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
      >
        {/* main button: direct file picker */}
        <div className="relative group">
          <button
            type="button"
            onClick={pickFromComputer}
            aria-label={addLabel}
            className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] text-white shadow-lg shadow-blue-600/30 transition-transform hover:scale-105 hover:from-[#2563EB] hover:to-[#1E40AF]"
          >
            <Plus size={22} strokeWidth={2.5} />
          </button>
          <span className="absolute -left-1.5 -top-1.5 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-[#0F172A] px-1.5 text-[11px] font-bold text-white shadow">
            {count}
          </span>
          {/* dark pill with a right-pointing caret, sitting to the LEFT of the + */}
          <span
            className={`pointer-events-none absolute right-full top-1/2 mr-3 -translate-y-1/2 whitespace-nowrap rounded-md bg-[#33333B] px-3.5 py-2 text-[13px] font-semibold text-white shadow-md transition-opacity ${
              open ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {addLabel}
            <span className="absolute -right-1 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rotate-45 bg-[#33333B]" />
          </span>
        </div>

        {/* dial sub-buttons, tooltips only on direct hover */}
        <div
          className={`flex flex-col items-center gap-3 transition-all duration-200 ${
            open ? 'pointer-events-auto translate-y-0 scale-100 opacity-100' : 'pointer-events-none -translate-y-2 scale-90 opacity-0'
          }`}
        >
          <div className="relative group">
            <button
              type="button"
              onClick={pickFromComputer}
              aria-label="Select from computer"
              className="relative flex h-10 w-10 items-center justify-center rounded-full bg-crimson-500 text-white shadow-lg transition-all hover:scale-105"
            >
              <Monitor size={17} />
            </button>
            <HoverTip>Select from computer</HoverTip>
          </div>
          <DrivePickButton onFiles={emit} onError={onError} tooltip="Select from Google Drive" />
          {/* circular A-Z sort button, last in the dial so it rides the same expand/collapse */}
          {showSort && (
            <div className="relative group">
              <button
                type="button"
                onClick={sort.onToggle}
                aria-label="Sort files by name"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200/80 bg-white text-slate-700 shadow-md transition hover:bg-gray-50"
              >
                <SortIcon size={18} />
              </button>
              <HoverTip>Sort files by name</HoverTip>
            </div>
          )}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={accept || undefined}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          emit(Array.from(e.target.files || []))
          e.target.value = ''
        }}
      />
    </>
  )
}
