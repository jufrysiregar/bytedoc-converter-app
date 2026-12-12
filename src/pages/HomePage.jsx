import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getTool } from '../lib/registry.jsx'
import { toolHref } from '../lib/routes.js'
import { useT } from '../lib/i18n.js'

/** The four showcase cards, each with its own palette and a staggered sheen. */
const FEATURED = [
  { id: 'photo-studio', descKey: 'home.featured.studio', gradient: 'bg-gradient-to-br from-[#0EA5E9] via-[#2563EB] to-[#4338CA]', delay: '0s' },
  { id: 'merge-pdf', descKey: 'home.featured.merge', gradient: 'bg-gradient-to-br from-[#2563EB] via-[#1D4ED8] to-[#3730A3]', delay: '0.6s' },
  { id: 'compress-pdf', descKey: 'home.featured.compress', gradient: 'bg-gradient-to-br from-[#0284C7] via-[#0369A1] to-[#0F766E]', delay: '1.2s' },
  { id: 'word-to-pdf', descKey: 'home.featured.word', gradient: 'bg-gradient-to-br from-[#4F46E5] via-[#6D28D9] to-[#7E22CE]', delay: '1.8s' },
]

const FILE_FORMATS = [
  { id: 'pdf', label: 'PDF', title: { id: 'Dokumen PDF', en: 'PDF document' } },
  { id: 'word', label: 'Word', title: { id: 'Microsoft Word 2010', en: 'Microsoft Word 2010' } },
  { id: 'ppt', label: 'PPT', title: { id: 'Microsoft PowerPoint 2010', en: 'Microsoft PowerPoint 2010' } },
  { id: 'excel', label: 'Excel', title: { id: 'Microsoft Excel 2010', en: 'Microsoft Excel 2010' } },
  { id: 'studio', label: 'Studio', title: { id: 'Photo Studio', en: 'Photo Studio' } },
]

function FormatArtwork({ type, className }) {
  if (type === 'pdf') {
    return (
      <svg aria-hidden="true" viewBox="0 0 128 128" className={className}>
        <defs><linearGradient id="pdf-sheet" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#FF6B68" /><stop offset="1" stopColor="#CB2027" /></linearGradient></defs>
        <path d="M38 9h37l25 25v76a9 9 0 0 1-9 9H38a9 9 0 0 1-9-9V18a9 9 0 0 1 9-9Z" fill="url(#pdf-sheet)" />
        <path d="M75 9v18a7 7 0 0 0 7 7h18" fill="#FFB0A9" />
        <path d="M78 48c-5 14-13 27-23 39m23-39c-2 12 5 26 19 31m-42 8c12-8 27-11 43-8m-43 8c-5 3-8 7-6 10 3 4 10-3 16-10m32 0c7 4 12 4 13 1 1-4-5-6-13-9m-33-31c-5-5-8-3-6 4 2 5 5 9 9 13" fill="none" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5" />
      </svg>
    )
  }
  if (type === 'word' || type === 'ppt' || type === 'excel') {
    const colors = {
      word: { back: '#40A9F3', front: '#185ABD', edge: '#103F91', letter: 'W' },
      ppt: { back: '#FF9A58', front: '#D24726', edge: '#A8321B', letter: 'P' },
      excel: { back: '#55C694', front: '#217346', edge: '#185C37', letter: 'X' },
    }[type]
    return (
      <svg aria-hidden="true" viewBox="0 0 128 128" className={className}>
        <path d="M53 12h40l22 22v76a8 8 0 0 1-8 8H53a8 8 0 0 1-8-8V20a8 8 0 0 1 8-8Z" fill={colors.back} />
        <path d="M93 12v17a5 5 0 0 0 5 5h17" fill="white" fillOpacity=".48" />
        <path d="M21 34h62a7 7 0 0 1 7 7v51a7 7 0 0 1-7 7H21a7 7 0 0 1-7-7V41a7 7 0 0 1 7-7Z" fill={colors.edge} />
        <path d="M18 29h58a7 7 0 0 1 7 7v52a7 7 0 0 1-7 7H18a7 7 0 0 1-7-7V36a7 7 0 0 1 7-7Z" fill={colors.front} />
        <text x="41" y="75" fill="white" fontFamily="Arial, sans-serif" fontSize="38" fontWeight="700" textAnchor="middle">{colors.letter}</text>
      </svg>
    )
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 128 128" className={className}>
      <rect x="12" y="17" width="104" height="94" rx="15" fill="#0F766E" />
      <rect x="21" y="26" width="86" height="76" rx="9" fill="#DDF8F2" />
      <circle cx="83" cy="47" r="10" fill="#FBBF24" />
      <path d="m28 91 23-27 15 17 10-11 24 21z" fill="#14B8A6" />
      <path d="m28 91 15-17 10 12 13-14 10 11 5-6 19 14z" fill="#0F766E" />
    </svg>
  )
}

export default function HomePage() {
  const { t, lang, toolName } = useT()
  const trackRef = useRef(null)
  const [activeFormatIndex, setActiveFormatIndex] = useState(0)
  const [atStart, setAtStart] = useState(true)
  const [atEnd, setAtEnd] = useState(false)
  const activeFormat = FILE_FORMATS[activeFormatIndex]

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const timer = window.setInterval(() => {
      setActiveFormatIndex((index) => (index + 1) % FILE_FORMATS.length)
    }, 3500)
    return () => window.clearInterval(timer)
  }, [])

  /* the arrows fade out at the edges, so they never look clickable when stuck */
  const measure = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    setAtStart(el.scrollLeft <= 4)
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4)
  }, [])

  useEffect(() => {
    measure()
    const el = trackRef.current
    if (!el) return undefined
    el.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      el.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [measure])

  const nudge = (dir) => {
    const el = trackRef.current
    if (!el) return
    el.scrollBy({ left: dir * Math.round(el.clientWidth * 0.8), behavior: 'smooth' })
  }

  const arrow = 'absolute top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-white/85 text-slate-800 shadow-[0_4px_16px_rgba(15,23,42,0.16)] backdrop-blur-md transition-all duration-200 active:scale-95'

  return (
    <div className="w-full overflow-x-clip">
      {/*
       * Hero: the header is fixed and transparent here, so the section simply
       * pads itself clear of the bar (no fragile negative margin) and carries
       * enough height for the transparent-to-solid scroll transition to read.
       */}
      <section className="relative isolate flex min-h-[760px] flex-col justify-center overflow-x-clip bg-white px-6 pb-16 pt-28 text-left sm:min-h-[820px] sm:px-10 sm:pt-32 lg:min-h-[660px] lg:px-12 lg:pb-20 lg:pt-36">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 block overflow-hidden">
          <span className="animate-hero-float-slow absolute -left-16 -top-12 h-56 w-56 rounded-full bg-blue-500/25 opacity-[0.14] blur-3xl sm:-left-10 sm:h-80 sm:w-80 sm:opacity-[0.16] lg:h-96 lg:w-96" />
          <span className="animate-hero-float-reverse absolute -right-14 top-16 h-52 w-52 rounded-full bg-sky-400/20 opacity-[0.14] blur-3xl sm:-right-8 sm:h-72 sm:w-72 sm:opacity-[0.16] lg:h-[420px] lg:w-[420px]" />
          <span className="animate-hero-pulse-soft absolute bottom-2 left-1/2 h-40 w-64 rounded-full bg-indigo-500/15 opacity-[0.14] blur-3xl sm:h-52 sm:w-96 sm:opacity-[0.16]" />
          <span className="animate-hero-dot-bob absolute left-[7%] top-[34%] h-2.5 w-2.5 rounded-full bg-blue-500/25 [animation-delay:0.2s] sm:left-[12%]" />
          <span className="animate-hero-dot-bob absolute right-[8%] top-[27%] h-4 w-4 rounded-full border border-sky-400/35 [animation-delay:1.1s] sm:right-[15%]" />
          <span className="animate-hero-dot-bob absolute left-[14%] top-[68%] h-2 w-2 rounded-full bg-indigo-500/25 [animation-delay:2s] sm:left-[23%]" />
          <span className="animate-hero-dot-bob absolute right-[13%] top-[72%] h-3 w-3 rounded-full border border-blue-500/30 [animation-delay:0.8s] sm:right-[25%]" />
          <span className="animate-hero-dot-bob absolute left-[28%] top-[22%] h-2 w-2 rounded-full bg-sky-400/30 [animation-delay:1.6s] sm:left-[34%]" />
          <span className="animate-hero-dot-bob absolute right-[29%] top-[81%] h-2.5 w-2.5 rounded-full bg-blue-500/25 [animation-delay:2.4s] sm:right-[34%]" />
          <span className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-transparent via-transparent to-[#F8FAFC]" />
        </div>
        <div className="relative z-10 mx-auto grid w-full max-w-[1240px] grid-cols-1 items-center gap-12 md:gap-16 lg:grid-cols-[1fr_0.92fr] lg:gap-10">
          <div className="enter-left relative">
            <h1 className="max-w-[760px] text-[42px] font-extrabold leading-[1.03] tracking-[-0.055em] text-slate-950 sm:text-6xl lg:text-[68px] xl:text-[76px]">
              {t('home.title')}
            </h1>
            <div className="mt-7 h-1.5 w-20 rounded-full bg-gradient-to-r from-blue-600 via-sky-400 to-indigo-500" />
            <p
              className="enter-right mt-7 max-w-[570px] text-base leading-7 text-slate-600 sm:text-lg sm:leading-8"
              style={{ animationDelay: '110ms' }}
            >
              {t('home.sub')}
            </p>
          </div>

          <div className="enter-right relative mx-auto w-full max-w-[500px]" style={{ animationDelay: '170ms' }}>
            <div className="relative h-[310px] overflow-hidden rounded-[30px] border border-slate-200 bg-[#F8FAFC] shadow-[0_24px_60px_-44px_rgba(15,23,42,0.28)] sm:h-[340px] sm:rounded-[36px]">
              <div className="absolute inset-x-5 top-5 flex items-center justify-between border-b border-slate-200/70 pb-3 sm:inset-x-7 sm:top-7">
                <span aria-hidden="true" className="flex items-center gap-1.5">
                  <i className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                  <i className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                  <i className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                </span>
                <span className="text-[10px] font-bold tracking-[0.16em] text-slate-400">{lang === 'id' ? 'FORMAT FILE' : 'FILE FORMAT'}</span>
              </div>

              <div className="absolute inset-x-0 top-[48%] h-[206px] -translate-y-1/2" aria-label={activeFormat.title[lang === 'id' ? 'id' : 'en']}>
                {FILE_FORMATS.map((format, index) => {
                  const depth = (index - activeFormatIndex + FILE_FORMATS.length) % FILE_FORMATS.length
                  const poses = [
                    { x: 0, y: 1, rotate: 0, scale: 1, opacity: 1 },
                    { x: 21, y: -8, rotate: 8, scale: 0.94, opacity: 0.98 },
                    { x: -21, y: -12, rotate: -8, scale: 0.92, opacity: 0.96 },
                    { x: 36, y: 8, rotate: 14, scale: 0.84, opacity: 0.9 },
                    { x: -36, y: 7, rotate: -14, scale: 0.82, opacity: 0.88 },
                  ]
                  const pose = poses[depth]
                  const selected = depth === 0
                  return (
                    <button
                      key={format.id}
                      type="button"
                      aria-label={format.title[lang === 'id' ? 'id' : 'en']}
                      aria-pressed={selected}
                      onClick={() => setActiveFormatIndex(index)}
                      className={`absolute top-1/2 flex h-[172px] w-[124px] flex-col items-center justify-center rounded-[20px] border border-white bg-white/95 shadow-[0_16px_32px_-16px_rgba(15,23,42,0.35)] transition-[transform,opacity,box-shadow] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] sm:h-[194px] sm:w-[148px] sm:rounded-[24px] ${selected ? 'shadow-[0_22px_44px_-18px_rgba(15,23,42,0.32)]' : ''}`}
                      style={{ left: `${50 + pose.x}%`, transform: `translate(-50%, -50%) translateY(${pose.y}px) rotate(${pose.rotate}deg) scale(${pose.scale})`, opacity: pose.opacity, zIndex: FILE_FORMATS.length - depth }}
                    >
                      <FormatArtwork type={format.id} className={`h-[76px] w-[76px] sm:h-[92px] sm:w-[92px] ${selected ? 'drop-shadow-[0_8px_10px_rgba(15,23,42,0.17)]' : ''}`} />
                      <span className="mt-2 text-xs font-bold tracking-tight text-slate-700 sm:text-sm">{format.label === 'Studio' && lang === 'id' ? 'Photo Studio' : format.label}</span>
                      <span className="mt-0.5 text-[9px] font-medium text-slate-400">{selected ? activeFormat.title[lang === 'id' ? 'id' : 'en'] : '\u00a0'}</span>
                    </button>
                  )
                })}
              </div>
              <div className="absolute inset-x-0 bottom-5 flex items-center justify-center gap-1.5" aria-hidden="true">
                {FILE_FORMATS.map((format, index) => <span key={format.id} className={`h-1.5 rounded-full transition-all duration-300 ${index === activeFormatIndex ? 'w-5 bg-blue-600' : 'w-1.5 bg-slate-300'}`} />)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sentinel the header watches: solid white from here down */}
      <div data-frequent-anchor className="h-px w-full" aria-hidden="true" />

      {/* Frequently used tools */}
      <section className="px-6 pb-16 pt-10 lg:px-10">
        <h2
          className="enter-left text-center text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px] lg:text-[32px]"
          style={{ animationDelay: '220ms' }}
        >
          {t('home.frequent')}
        </h2>

        <div className="relative md:static">
        <div
          ref={trackRef}
          className="no-scrollbar mt-8 flex snap-x snap-mandatory gap-3.5 overflow-x-auto scroll-smooth px-1 pb-2 md:grid md:grid-cols-4 md:gap-5 md:overflow-visible md:px-0 md:pb-0"
        >
          {FEATURED.map(({ id, descKey, gradient, delay }) => {
            const tool = getTool(id)
            if (!tool) return null
            return (
              <Link
                key={id}
                to={toolHref(tool, lang)}
                className={`group relative w-[78%] shrink-0 snap-start overflow-hidden rounded-2xl p-7 text-white shadow-xl transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl md:w-auto md:shrink ${gradient}`}
              >
                <span
                  aria-hidden="true"
                  style={{ animationDelay: delay }}
                  className="card-shimmer pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent opacity-80 skew-x-[-20deg] group-hover:opacity-100"
                />
                <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-white/25 bg-white/20 text-white backdrop-blur-sm">
                  <tool.icon size={24} />
                </span>
                <h3 className="text-[20px] font-bold leading-snug">{toolName(tool)}</h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-white/90">{t(descKey)}</p>
              </Link>
            )
          })}
        </div>

        {/* edge-aware carousel arrows, mobile only */}
          <button
            type="button"
            onClick={() => nudge(-1)}
            aria-label={t('home.prevCard')}
            className={`${arrow} left-1.5 md:hidden ${atStart ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={() => nudge(1)}
            aria-label={t('home.nextCard')}
            className={`${arrow} right-1.5 md:hidden ${atEnd ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </section>
    </div>
  )
}
