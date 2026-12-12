import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { useT } from '../lib/i18n.js'
import { hrefFor } from '../lib/routes.js'

/** The 12 questions, in the order they are shown. */
const ITEMS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

/**
 * /faq as a single-open accordion: opening one question closes the previous one.
 * The panel animates with the grid-rows trick, so no height measuring is needed.
 */
export default function FaqPage() {
  const { t, lang } = useT()
  const [openIndex, setOpenIndex] = useState(0)

  const toggle = (i) => setOpenIndex((current) => (current === i ? null : i))

  return (
    <div className="w-full bg-[#F8FAFC]">
      <div className="mx-auto w-full max-w-[1400px] px-6 py-12 md:px-12 md:py-16">
        <header className="mx-auto mb-10 max-w-3xl text-center">
          <h1 className="text-[32px] font-extrabold tracking-tight text-[#0F172A] md:text-[38px]">{t('faq.title')}</h1>
          <p className="mt-3 text-[16.5px] leading-relaxed text-[#475569]">{t('faq.lead')}</p>
        </header>

        <div className="mx-auto max-w-3xl space-y-3">
          {ITEMS.map((n) => {
            const i = n - 1
            const open = openIndex === i
            const id = `faq-item-${n}`
            return (
              <div
                key={n}
                className={`rounded-xl border transition-colors ${
                  open ? 'border-[#2563EB]/40 bg-blue-50/30' : 'border-gray-200 bg-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggle(i)}
                  aria-expanded={open}
                  aria-controls={id}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <span className="text-[16px] font-bold leading-snug text-[#0F172A]">{t(`faq.q${n}`)}</span>
                  <ChevronDown
                    size={19}
                    aria-hidden="true"
                    className={`shrink-0 text-[#2563EB] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                  />
                </button>

                <div id={id} className="grid transition-all duration-300 ease-out" style={{ gridTemplateRows: open ? '1fr' : '0fr' }}>
                  <div className="overflow-hidden">
                    <p className="px-5 pb-5 text-[15.5px] leading-relaxed text-[#334155]">{t(`faq.a${n}`)}</p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <p className="mt-10 text-center text-[15px] text-[#475569]">
          {t('faq.ask')}{' '}
          <Link to={hrefFor('feedback', lang)} className="font-bold text-[#2563EB] hover:text-[#1D4ED8]">
            {t('faq.askLink')}
          </Link>
        </p>
      </div>
    </div>
  )
}
