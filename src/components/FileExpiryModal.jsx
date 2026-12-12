import { useEffect } from 'react'
import { useT } from '../lib/i18n.js'
import { splitHMS } from '../lib/timeleft.js'

/**
 * "Waktu ketersediaan file", the modal behind the red trash button on every
 * completion screen. Drops in with a pendulum swing, shows the live 01:59:59
 * window, and wipes the job when the user confirms.
 */
export default function FileExpiryModal({ open, seconds, onClose, onDeleteNow }) {
  const { t } = useT()

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  const { h, m, s } = splitHMS(seconds)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('expiry.title')}
        className="file-swing relative w-full max-w-[420px] rounded-2xl bg-white p-6 shadow-2xl sm:p-7"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-[18px] text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#1E1E24]"
        >
          ×
        </button>

        <h2 className="text-center text-[26px] font-bold text-[#33333B]">{t('expiry.title')}</h2>
        <p className="mt-3 text-center text-[15px] text-[#5E5E66]">{t('expiry.sub')}</p>

        <div className="mt-6 grid grid-cols-3 gap-3 text-center">
          {[
            [h, t('expiry.hours')],
            [m, t('expiry.minutes')],
            [s, t('expiry.seconds')],
          ].map(([value, label]) => (
            <div key={label} className="rounded-xl border border-gray-200 bg-slate-50 py-4">
              <div className="text-[36px] font-normal leading-none tabular-nums text-[#33333B]">{value}</div>
              <div className="mt-2 text-[12.5px] font-semibold text-[#5E5E66]">{label}</div>
            </div>
          ))}
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onDeleteNow}
            className="rounded-lg bg-[#E5322D] px-6 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-[#D12824]"
          >
            {t('expiry.deleteNow')}
          </button>
        </div>
      </div>
    </div>
  )
}
