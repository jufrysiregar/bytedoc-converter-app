import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

/**
 * Explains exactly what to put in .env to switch the Drive button on.
 * Portal to document.body + z-[9999] so no ancestor transform can trap it.
 */
export default function DriveSetupModal({ missing = [], onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Google Drive setup">
      <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-md" onClick={onClose} />
      <div className="relative w-full max-w-lg animate-fade-in-up rounded-2xl bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        <h2 className="pr-8 text-lg font-bold text-ink-900">Google Drive needs a one-time setup</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          The picker runs entirely in your browser, ByteDoc has no backend, so Google must recognise
          <span className="font-semibold"> this site's origin</span> as trusted. Add two values to a
          <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs">.env</code> file in the project root, then
          restart the dev server.
        </p>

        <pre className="thin-scroll mt-4 overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs leading-relaxed text-emerald-200">{`VITE_GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
VITE_GOOGLE_API_KEY=AIza...`}</pre>

        <ol className="mt-4 space-y-2 text-sm text-slate-600">
          <li>
            <span className="font-bold text-ink-900">1.</span> Google Cloud Console → create a project, enable the
            <span className="font-semibold"> Google Drive API </span> and
            <span className="font-semibold"> Google Picker API</span>.
          </li>
          <li>
            <span className="font-bold text-ink-900">2.</span> Credentials → OAuth client ID → type
            <span className="font-semibold"> Web application</span>. Under
            <span className="font-semibold"> Authorized JavaScript origins</span> add
            <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs">{typeof window !== 'undefined' ? window.location.origin : 'your origin'}</code>
            and your production domain. Copy the client ID.
          </li>
          <li>
            <span className="font-bold text-ink-900">3.</span> Credentials → Create credentials → API key (restrict it
            to the Drive API if you like). Copy the key.
          </li>
          <li>
            <span className="font-bold text-ink-900">4.</span> Save the <code className="rounded bg-slate-100 px-1">.env</code> file and
            restart <code className="rounded bg-slate-100 px-1">npm run dev</code>, Vite only reads env vars at startup.
          </li>
        </ol>

        {missing.length > 0 && (
          <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
            Currently missing: {missing.join(', ')}
          </p>
        )}

        <p className="mt-4 text-xs leading-relaxed text-slate-400">
          Files you pick are downloaded straight from Google into this tab's memory and processed locally, the same
          privacy guarantee as the other tools. "Upload from computer" keeps working with no setup at all.
        </p>
      </div>
    </div>,
    document.body
  )
}
