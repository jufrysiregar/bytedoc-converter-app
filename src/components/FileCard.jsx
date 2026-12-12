import { Check, Download, RotateCw, X } from 'lucide-react'

/**
 * Fixed-dimension compact portrait file card (iLovePDF style).
 *
 * The card box is ALWAYS 205x275, never stretched to the stage width, while the
 * thumbnail inside is contain-fitted, so landscape and portrait documents both keep
 * their natural proportions.
 *
 * A card shows exactly three permanent things: the preview, and a single-line
 * truncated filename. Everything else is hover-only:
 *  - `info`  -> dark floating tooltip above the card (e.g. "1.46 MB - 2912x1440")
 *  - `onRotate` / `onRemove` / `onDownload` -> circular grey buttons, top-right
 *
 * Props:
 * - url            thumbnail image URL (data/object URL)
 * - glyph          fallback node when there is no thumbnail (e.g. file icon)
 * - label          filename / page label (truncated at the bottom)
 * - check          green circular tick in the top-left corner (Split PDF "Pages" tab)
 * - info           hover tooltip text (file size + natural pixel dimensions)
 * - footer         optional small line under the label (state labels, NOT file size)
 * - badge          floating text badge (top-right), e.g. segment number
 * - selected/dimmed highlight state
 * - onSelect, onRotate, onRemove, onDownload
 * - overlay        absolutely-positioned preview layer inside the thumbnail frame
 * - rotation       CSS rotation of the thumbnail (preview only)
 * - sheet          custom content for the thumbnail frame (overrides url/glyph)
 * - cardClass / frameClass  override the default 205x275 card / filling frame
 * - nodeRef, style, handleProps  wired by @dnd-kit sortable wrappers
 */
export default function FileCard({
  url,
  glyph = null,
  label,
  info = null,
  footer = null,
  badge = null,
  selected = false,
  dimmed = false,
  check = false,
  rotation = 0,
  overlay = null,
  sheet = null,
  cardClass = 'h-[275px] w-[240px]',
  frameClass = 'flex-1 my-1',
  onSelect,
  onRotate,
  onRemove,
  onDownload,
  nodeRef,
  style,
  handleProps = null,
}) {
  const thumb = (
    <div className={`flex w-full items-center justify-center overflow-hidden rounded-lg ${frameClass}`}>
      {sheet != null ? (
        sheet
      ) : url ? (
        <img
          src={url}
          alt={label || ''}
          className="h-auto max-h-full w-auto max-w-full object-contain shadow-sm"
          style={{ transform: rotation ? `rotate(${rotation}deg)` : undefined }}
          draggable={false}
        />
      ) : (
        glyph
      )}
    </div>
  )

  const roundBtn =
    'flex h-7 w-7 items-center justify-center rounded-full bg-gray-100 text-slate-700 shadow-xs transition-colors hover:bg-gray-200'

  /* destructive action reads red, the rest stay neutral */
  const removeBtn =
    'flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 shadow-sm transition-colors hover:border-red-500 hover:bg-red-500 hover:text-white'

  const actions = (onRotate || onRemove || onDownload) && (
    <div className="absolute right-1 top-1 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
      {onDownload && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onDownload()
          }}
          className={roundBtn}
          title="Download this file"
        >
          <Download size={13} />
        </button>
      )}
      {onRotate && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onRotate()
          }}
          className={roundBtn}
          title="Rotate 90° clockwise"
        >
          <RotateCw size={13} />
        </button>
      )}
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          className={removeBtn}
          title="Remove"
        >
          <X size={13} />
        </button>
      )}
    </div>
  )

  return (
    <div
      ref={nodeRef}
      style={style}
      className={`group relative flex shrink-0 flex-col items-center justify-between rounded-xl border bg-white p-4 shadow-[0_4px_20px_rgba(15,23,42,0.07)] transition-colors duration-200 ${cardClass} ${
        selected ? 'border-blue-500 ring-2 ring-blue-100' : 'border-gray-200/80'
      }`}
    >
      {info && (
        <div className="pointer-events-none absolute -top-9 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#0F172A]/90 px-2.5 py-1 text-[11.5px] font-semibold text-white shadow-sm opacity-0 transition-opacity group-hover:opacity-100">
          {info}
        </div>
      )}

      <div className="relative flex min-h-0 w-full flex-1 flex-col">
        {handleProps ? (
          <div
            {...handleProps}
            onClick={() => onSelect?.()}
            className="flex min-h-0 w-full flex-1 cursor-grab flex-col touch-none active:cursor-grabbing"
          >
            {thumb}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onSelect?.()}
            className={`flex min-h-0 w-full flex-1 flex-col items-stretch justify-center ${onSelect ? 'cursor-pointer' : 'cursor-default'}`}
          >
            {thumb}
          </button>
        )}

        {dimmed && <div className="pointer-events-none absolute inset-0 rounded-lg bg-white/60 backdrop-grayscale" />}

        {overlay && <div className="pointer-events-none absolute inset-0">{overlay}</div>}

        {check && (
          <span className="absolute left-1.5 top-1.5 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow-md ring-2 ring-white">
            <Check size={14} strokeWidth={3} />
          </span>
        )}

        {badge && (
          <span className="absolute right-0 top-0 rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">{badge}</span>
        )}

        {actions}
      </div>

      <div className="w-full px-1 pt-3 text-center">
        <p className="w-full truncate text-[13px] font-medium text-[#334155]" title={label}>
          {label}
        </p>
        {footer && <p className="mt-0.5 text-[10px] text-slate-400">{footer}</p>}
      </div>
    </div>
  )
}
