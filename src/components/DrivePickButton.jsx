import DriveGlyph from './DriveGlyph.jsx'

/**
 * Circular red Google Drive button, used in two places: the initial tool screen
 * (next to the big Select button) and inside the floating "+" speed-dial.
 * Computer + Google Drive only, no Dropbox.
 *
 * Currently INERT BY DESIGN: the button stays visible but clicking it does nothing
 * (no picker, no modal, no alert, no API call). Google Drive wiring lives in
 * src/lib/gdrive.js + DriveSetupModal.jsx and is intentionally not triggered here
 * until the OAuth client is configured.
 *
 * The tooltip appears only when the pointer is directly over this circle.
 */
export default function DrivePickButton({ size = 'md', tooltip = 'Select from Google Drive', className = '' }) {
  const dims = size === 'lg' ? 'h-11 w-11' : 'h-10 w-10'
  // mark spans ~50% of the circle diameter, matching the reference design
  const icon = size === 'lg' ? 22 : 20

  return (
    <button
      type="button"
      onClick={(e) => e.preventDefault()}
      aria-label={tooltip}
      aria-disabled="true"
      className={`group relative flex ${dims} shrink-0 items-center justify-center rounded-full bg-crimson-500 text-white shadow-md transition-transform hover:scale-105 hover:bg-crimson-600 ${className}`}
    >
      <DriveGlyph size={icon} />
      <span className="pointer-events-none absolute right-full top-1/2 mr-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
        {tooltip}
        <span className="absolute -right-1 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rotate-45 bg-slate-900" />
      </span>
    </button>
  )
}
