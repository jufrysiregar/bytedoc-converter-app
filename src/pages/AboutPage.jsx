/* LinkIcon is lucide's diagonal chain, named so it never clashes with react-router */
import { Handshake, Link as LinkIcon, ShieldCheck } from 'lucide-react'
import photo from '../assets/foto.jpg'
import BrandIcon from '../components/BrandIcon.jsx'
import { CREATOR, EXTERNAL } from '../lib/links.js'
import { useT } from '../lib/i18n.js'

/** One label/value line inside the ID card, with a hairline between rows. */
function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-6 px-6 py-3.5">
      <dt className="shrink-0 text-[12.5px] font-bold uppercase tracking-wider text-gray-400">{label}</dt>
      <dd className="min-w-0 text-right text-[14.5px] font-medium text-[#0F172A]">{children}</dd>
    </div>
  )
}

const linkClass = 'text-[#2563EB] transition-colors hover:text-[#1D4ED8] hover:underline break-words'

/**
 * Executive bento card: accent bar, icon + title header with a mono index,
 * then one editorial paragraph. Stretches to equal height inside the grid row.
 */
function BentoCard({ index, icon: Icon, iconClass, accentClass, title, children }) {
  return (
    <section className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_4px_24px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_12px_32px_rgba(15,23,42,0.08)]">
      <span className={`h-1 w-full ${accentClass}`} aria-hidden="true" />

      <header className="flex items-center justify-between gap-4 border-b border-slate-100 px-6 pb-4 pt-6 sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconClass}`}>
            <Icon size={19} aria-hidden="true" />
          </span>
          <h2 className="min-w-0 text-lg font-bold tracking-tight text-slate-900 sm:text-[19px]">{title}</h2>
        </div>
        <span className="rounded-md border border-slate-200/70 bg-slate-50 px-2.5 py-1 font-mono text-xs font-semibold tracking-widest text-slate-400">
          {index}
        </span>
      </header>

      <div className="flex-1 px-6 py-5 sm:px-7 sm:py-6">
        <p className="text-[14.5px] leading-[1.75] text-slate-600 sm:text-[15px]">{children}</p>
      </div>
    </section>
  )
}

/**
 * Tentang / About: a table-style creator ID card, the reason ByteDoc exists,
 * and an open invitation to collaborate. Identity data comes from links.js so
 * the footer and this page can never disagree.
 */
export default function AboutPage() {
  const { t } = useT()

  return (
    <div className="w-full bg-[#F8FAFC]">
      <div className="mx-auto w-full max-w-[1400px] px-6 py-14 md:px-12 md:py-20">
        {/* only the heading, big and centred: no subtitle underneath */}
        <h1 className="mb-8 text-center text-3xl font-extrabold tracking-tight text-slate-900 sm:mb-10 sm:text-4xl md:text-[40px]">
          {t('about.pageTitle')}
        </h1>

        {/* A · creator ID card */}
        <section className="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-gray-200/90 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] px-6 py-4">
            <h2 className="min-w-0 text-[12.5px] font-bold uppercase leading-snug tracking-[0.14em] text-white">{t('about.card')}</h2>
            <span className="rounded-md bg-white/20 px-2.5 py-1 text-[11.5px] font-bold tracking-wide text-white">ByteDoc</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[240px_1fr]">
            <div className="flex flex-col items-center justify-center border-b border-gray-200/80 bg-slate-50 p-6 md:border-b-0 md:border-r">
              <img
                src={photo}
                alt={t('about.photoAlt')}
                className="h-48 w-40 rounded-xl border border-gray-200 object-cover object-top shadow-sm sm:h-52 sm:w-44"
              />
            </div>

            <dl className="divide-y divide-gray-100">
              <Row label={t('about.name')}>{CREATOR.name}</Row>
              <Row label={t('about.education')}>
                {t('about.edu')} <em className="font-normal italic text-gray-500">({CREATOR.eduYears})</em>
              </Row>
              <Row label={t('about.location')}>{CREATOR.location}</Row>
              <Row label={t('about.email')}>
                <a href={`mailto:${CREATOR.email}`} className={linkClass}>
                  {CREATOR.email}
                </a>
              </Row>
              <Row label={t('about.github')}>
                <a href={CREATOR.github} {...EXTERNAL} className={linkClass}>
                  {CREATOR.github.replace('https://', '')}
                </a>
              </Row>
              <Row label={`${t('about.linkedin')} & ${t('about.portfolio')}`}>
                <span className="inline-flex flex-wrap items-center justify-end gap-x-4 gap-y-1">
                  <a href={CREATOR.linkedin} {...EXTERNAL} className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#2563EB] transition-colors hover:text-[#1D4ED8]">
                    <BrandIcon name="linkedin" size={15} />
                    {t('about.linkedin')}
                  </a>
                  <a href={CREATOR.portfolio} {...EXTERNAL} className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#2563EB] transition-colors hover:text-[#1D4ED8]">
                    <LinkIcon size={15} />
                    {t('about.portfolio')}
                  </a>
                </span>
              </Row>
            </dl>
          </div>
        </section>

        {/* B + C · two executive cards, aligned to the ID card width */}
        <div className="mx-auto mt-6 grid max-w-4xl grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
          <BentoCard
            index="01"
            icon={ShieldCheck}
            iconClass="border border-blue-100 bg-blue-50 text-[#2563EB]"
            accentClass="bg-gradient-to-r from-[#2563EB] to-[#3B82F6]"
            title={t('about.purposeTitle')}
          >
            {t('about.purpose')}
          </BentoCard>

          <BentoCard
            index="02"
            icon={Handshake}
            iconClass="border border-slate-200/80 bg-slate-100 text-slate-800"
            accentClass="bg-gradient-to-r from-slate-800 to-slate-600"
            title={t('about.collabTitle')}
          >
            {t('about.collab')}
          </BentoCard>
        </div>
      </div>
    </div>
  )
}
