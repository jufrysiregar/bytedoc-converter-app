import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import logoUrl from '../assets/logo.png'
import BrandIcon from './BrandIcon.jsx'
import { CREATOR } from '../lib/links.js'
import { hrefFor } from '../lib/routes.js'
import { useT } from '../lib/i18n.js'

/* Six entries, split three and three under a centred heading. */
const INFO_LEFT = [
  { key: 'footer.about', routeKey: 'about' },
  { key: 'footer.faq', routeKey: 'faq' },
  { key: 'footer.feedback', routeKey: 'feedback' },
]
const INFO_RIGHT = [
  { key: 'footer.securityPrivacy', routeKey: 'securityPrivacy' },
  { key: 'footer.privacy', routeKey: 'privacy' },
  { key: 'footer.terms', routeKey: 'terms' },
]

const ICON_BTN =
  'flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-gray-700 text-gray-200 transition-colors hover:border-[#2563EB] hover:bg-[#2563EB]/10 hover:text-white'

/* Exact left-to-right order asked for: Porto., LinkedIn, Facebook, Instagram. */
const PLATFORMS = [
  { id: 'porto', text: 'footer.porto', href: CREATOR.portfolio },
  { id: 'linkedin', label: 'LinkedIn', href: CREATOR.linkedin },
  { id: 'facebook', label: 'Facebook', href: null },
  { id: 'instagram', label: 'Instagram', href: null },
]

/**
 * Black footer for the landing / info pages. Tool workspaces never render it,
 * so their viewport stays locked to the editor height.
 */
export default function Footer() {
  const { t, lang } = useT()
  const [toast, setToast] = useState('')
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  /* the two socials without a destination only raise a notice */
  const ping = () => {
    setToast(t('footer.unavailable'))
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(''), 2600)
  }

  const link = (item) => (
    <Link to={hrefFor(item.routeKey, lang)} className="text-gray-300 transition-colors hover:text-white">
      {t(item.key)}
    </Link>
  )

  return (
    <footer className="relative border-t border-gray-800 bg-[#0B0F19] text-gray-300">
      {/* top row: brand on the left, INFORMATION block on the right */}
      <div className="px-6 py-12 md:px-12">
        <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-12 border-b border-white/10 pb-6 lg:gap-10 lg:pb-10 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-sm">
            <span className="inline-flex h-12 w-fit cursor-default items-center rounded-lg bg-white px-3 py-2">
              <img src={logoUrl} alt="ByteDoc" className="h-9 w-auto object-contain" />
            </span>
            <p className="mt-4 text-[15.5px] leading-relaxed text-gray-300">{t('footer.blurb')}</p>
            <p className="mt-5 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-widest text-blue-400">
              <ShieldCheck size={16} className="shrink-0 text-emerald-400" aria-hidden="true" />
              <span className="badge-blink">{t('footer.local')}</span>
            </p>
          </div>

          {/* heading is centred over its own grid, links all left aligned */}
          <div className="inline-flex w-full flex-col items-stretch sm:w-auto lg:ml-auto">
            <h4 className="mb-4 text-left text-xs font-bold uppercase tracking-[0.16em] text-white sm:text-center">{t('footer.info')}</h4>
            <ul className="grid grid-flow-col grid-cols-1 grid-rows-6 gap-y-3 text-left text-[15.5px] font-medium sm:grid-cols-2 sm:grid-rows-3 sm:gap-x-10 lg:gap-x-12">
              {[...INFO_LEFT, ...INFO_RIGHT].map((item) => (
                <li key={item.routeKey}>{link(item)}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* developer links + copyright */}
      <div className="border-t border-gray-800 px-6 pb-8 pt-5 md:px-12 lg:pt-8">
        <div className="mx-auto flex w-full max-w-[1400px] flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <h4 className="text-[14px] font-bold uppercase tracking-wider text-white">{t('footer.dev')}</h4>
            <div className="mt-4 flex items-center gap-3">
              {PLATFORMS.map(({ id, label, text, href }) =>
                text ? (
                  <a
                    key={id}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-10 items-center justify-center rounded-lg border border-gray-700 px-4 text-[15px] font-bold tracking-tight text-gray-200 transition-colors hover:border-[#2563EB] hover:bg-[#2563EB]/10 hover:text-white"
                  >
                    {t(text)}
                  </a>
                ) : href ? (
                  <a key={id} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className={ICON_BTN}>
                    <BrandIcon name={id} />
                  </a>
                ) : (
                  <button key={id} type="button" onClick={ping} aria-label={label} className={ICON_BTN}>
                    <BrandIcon name={id} />
                  </button>
                )
              )}
            </div>
          </div>
          <p className="mt-6 w-full text-center text-[14px] text-gray-400 lg:mt-0 lg:w-auto lg:text-right">{t('footer.rights')}</p>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#1E293B] px-5 py-3 text-[13px] font-semibold text-white shadow-2xl"
        >
          {toast}
        </div>
      )}
    </footer>
  )
}
