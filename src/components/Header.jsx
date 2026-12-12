import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ChevronDown, Globe } from 'lucide-react'
import logoUrl from '../assets/logo.png'
import { NAV_CONVERT_PDF, toolsByIds, toolsByCategory } from '../lib/registry.jsx'
import { hrefFor, routeFromPath, toolHref } from '../lib/routes.js'
import { setLang as setStoredLang, useT, LANGS } from '../lib/i18n.js'
import { useDownloadStage } from '../lib/uiState.js'
import MegaMenu from './MegaMenu.jsx'
import ToolBadge from './ToolBadge.jsx'

/* Dropdown columns: titles are dictionary keys, so they follow the active language. */
const CONVERT_COLUMNS = [
  { titleKey: 'cat.convertTo', tools: toolsByIds(NAV_CONVERT_PDF.to) },
  { titleKey: 'cat.convertFrom', tools: toolsByIds(NAV_CONVERT_PDF.from) },
]

/* The 6 header items. `dropdown` decides which panels stay; PHOTO STUDIO is a plain link. */
const NAV_ITEMS = [
  { key: 'nav.merge', route: '/merge-pdf', toolKey: 'merge-pdf' },
  { key: 'nav.split', route: '/split-pdf', toolKey: 'split-pdf' },
  { key: 'nav.compress', route: '/compress-pdf', toolKey: 'compress-pdf' },
  { key: 'nav.convert', dropdown: 'convert' },
  { key: 'nav.photo', route: '/photo-studio', toolKey: 'photo-studio' },
  { key: 'nav.all', dropdown: 'all' },
]

/* Mobile drawer sections: one column per category group, all 30 registry tools. */
const MOBILE_GROUPS = [
  { key: 'drawer.organize', tools: toolsByCategory('organize') },
  { key: 'drawer.optimize', tools: toolsByCategory('optimize') },
  { key: 'drawer.convertTo', tools: toolsByIds(NAV_CONVERT_PDF.to) },
  { key: 'drawer.convertFrom', tools: toolsByIds(NAV_CONVERT_PDF.from) },
  { key: 'drawer.editSecurity', tools: [...toolsByCategory('edit'), ...toolsByCategory('security')] },
  { key: 'drawer.photo', tools: toolsByCategory('photo') },
]

/**
 * Drawer cascade timing: every row gets a small progressive delay, capped so the
 * whole list has finished landing within about 350ms.
 */
const DRAWER_DELAY = new Map()
MOBILE_GROUPS.flatMap((group) => group.tools.map((tool) => tool.id)).forEach((id, i) =>
  DRAWER_DELAY.set(id, Math.min(i * 28, 350))
)
const drawerDelay = (id) => ({ animationDelay: `${DRAWER_DELAY.get(id) ?? 0}ms` })

/**
 * ONE shared nav typography for every top-level item (plain links, HoverMenu triggers
 * and ALL PDF TOOLS) so they can never drift apart in size/weight.
 * Weight stays at semibold, because the user asked for the header text NOT to be thick.
 */
const NAV_TEXT =
  'shrink-0 whitespace-nowrap text-[13px] xl:text-[14px] 2xl:text-[16px] font-semibold uppercase tracking-[0.02em] transition-colors rounded-md px-1 py-2'
const NAV_IDLE = 'text-[#1E1E24] hover:text-[#2563EB]'
const NAV_ACTIVE = 'text-[#2563EB]'
/* while a tool shows its completion/download screen the whole bar goes neutral,
   exactly like iLovePDF's /download step (no red item for the current tool) */
const NAV_NEUTRAL = 'text-[#1E293B]'

/**
 * Header height per breakpoint. The bar is fixed, so this value also drives the
 * spacer on inner pages and the transparent-to-solid scroll threshold.
 * Read live (matchMedia) so rotating a device or resizing DevTools stays exact.
 */
const BAR_H = { mobile: 68, desktop: 80 }
const BAR_CLASS = 'h-[68px] lg:h-[80px]'
/* Inner pages pad themselves clear of the fixed bar (safe-area included). */
export const HEADER_PT = 'pt-[calc(68px+env(safe-area-inset-top))] lg:pt-[calc(80px+env(safe-area-inset-top))]'

/** Current bar height in pixels, recomputed on every check. */
function barHeight() {
  return typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches
    ? BAR_H.desktop
    : BAR_H.mobile
}

/**
 * The logo is the same picture everywhere. Below `lg` it matches the drawer
 * header exactly, so opening the menu never resizes or nudges it.
 */
const LOGO_CLASS = 'h-10 w-auto object-contain lg:h-16'

/**
 * Hamburger whose bars move EXACTLY like the original morph (glide to the
 * centre while rotating, middle fades, `transition-all duration-300 ease-out`)
 * but they fade out on the way in, and the final crisp X is then SLASHED in by
 * the two strokes the way the Boruto title card does it, with a small flash at
 * the crossing. Closing retracts the strokes and the bars glide back with the
 * original 300ms ease-out. Rendered in both the top bar and the drawer header
 * at the same coordinates, so the cross lands in place.
 */
function MenuMorph({ open, onClick, label }) {
  const bar = 'absolute left-[9px] right-[9px] h-[2px] rounded-full bg-current transition-all duration-300 ease-out'
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-expanded={open}
      className={`relative flex h-10 w-10 cursor-pointer items-center justify-center text-[#1E1E24] transition-colors hover:text-[#2563EB] ${open ? 'mm-open' : ''}`}
    >
      <span className={`${bar} ${open ? 'top-1/2 -translate-y-1/2 rotate-45 opacity-0' : 'top-[13px] rotate-0 opacity-100'}`} />
      <span className={`${bar} top-1/2 -translate-y-1/2 transition-opacity duration-200 ${open ? 'opacity-0' : 'opacity-100'}`} />
      <span className={`${bar} ${open ? 'top-1/2 -translate-y-1/2 -rotate-45 opacity-0' : 'bottom-[13px] rotate-0 opacity-100'}`} />
      <span className="mm-stroke mm-stroke-a" aria-hidden="true" />
      <span className="mm-stroke mm-stroke-b" aria-hidden="true" />
      <span className="mm-flash" aria-hidden="true" />
    </button>
  )
}

/** Segmented ID | EN pill used inside the mobile drawer header. */
function LangSegment({ lang, onPick }) {
  return (
    <div className="inline-flex items-center rounded-full border border-slate-200/90 bg-slate-100 p-0.5">
      {LANGS.map((code) => {
        const active = code === lang
        return (
          <button
            key={code}
            type="button"
            onClick={() => onPick(code)}
            aria-pressed={active}
            className={`cursor-pointer rounded-full px-2.5 py-1 text-[11.5px] font-bold tracking-wide transition-all ${
              active ? 'bg-[#2563EB] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {code === 'id' ? 'ID' : 'EN'}
          </button>
        )
      })}
    </div>
  )
}

/** Pill shown next to a disabled tool name (`Segera` / `Soon`). */
function SoonPill() {
  const { t } = useT()
  return (
    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
      {t('ui.soon')}
    </span>
  )
}

function MenuItem({ tool, onNavigate }) {
  const { lang, toolName } = useT()

  // disabled for V1: still listed so the menu stays balanced, but not interactive
  if (tool.comingSoon) {
    return (
      <div
        aria-disabled="true"
        className="flex min-w-0 select-none items-center gap-3 rounded-lg px-2.5 py-1.5 opacity-45 grayscale cursor-not-allowed"
      >
        <ToolBadge tool={tool} />
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[15px] leading-snug font-semibold text-slate-800">
          {toolName(tool)}
          <SoonPill />
        </span>
      </div>
    )
  }

  return (
    <NavLink
      to={toolHref(tool, lang)}
      onClick={onNavigate}
      className={({ isActive }) =>
        `group flex min-w-0 items-center gap-3 rounded-lg px-2.5 py-1.5 transition-colors ${isActive ? 'bg-blue-50/70' : 'hover:bg-slate-50'}`
      }
    >
      <ToolBadge tool={tool} />
      <span className="min-w-0 text-[15px] leading-snug font-semibold text-slate-800 transition-colors group-hover:text-crimson-500">
        {toolName(tool)}
      </span>
    </NavLink>
  )
}

/**
 * ONE shared floating-card surface for both panels (CONVERT PDF + ALL PDF TOOLS):
 * same radius, border, shadow and the invisible `before:` hover bridge across the
 * 16px gap. Padding and width are per-panel (`widthClass` / the mega wrapper) because
 * the 6-column mega needs more breathing room than a 2-column list.
 */
const PANEL_SURFACE =
  'relative rounded-2xl border border-gray-200/90 bg-white shadow-[0_14px_38px_rgba(15,23,42,0.13)]'

/**
 * Shared upward caret: h-4 w-4 at -top-[9px]. Its tip reaches ~12.3px above the card,
 * which sits inside the 16px transparent gap created by PANEL_DROP below the header.
 */
const PANEL_CARET =
  'absolute -top-[9px] h-4 w-4 rotate-45 border-l border-t border-gray-200/90 bg-white'

/**
 * Outer hover wrapper: transparent, positioned at the anchor's bottom edge with a
 * 16px padding-top. That padding is BOTH the visible grey gap (page background shows
 * through, no bg-white/border/shadow here) and the hover bridge, because it belongs
 * to the same element the pointer is already inside. The white card lives INSIDE it.
 */
const PANEL_DROP = 'top-full bg-transparent pt-4'

/**
 * Hover dropdown: floating white card with an upward caret notch, opened on
 * mouse-enter (150 ms close delay) and closable by click / Escape.
 * Only KONVERSI PDF uses this now, STUDIO FOTO is a direct link with no chevron.
 */
function HoverMenu({ label, open, onOpen, onClose, children, widthClass, activeTone = NAV_ACTIVE }) {
  const triggerClass = `flex items-center gap-1.5 ${NAV_TEXT} ${open ? activeTone : NAV_IDLE}`

  return (
    <div className="relative flex h-full items-center" onMouseEnter={onOpen} onMouseLeave={onClose}>
      <button type="button" onClick={() => (open ? onClose() : onOpen())} aria-expanded={open} className={triggerClass}>
        {label}
        <ChevronDown size={16} className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      <div
        className={`absolute left-1/2 ${PANEL_DROP} z-50 -translate-x-1/2 transition-all duration-200 ${
          open ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none -translate-y-1 opacity-0'
        }`}
      >
        <div className={`${PANEL_SURFACE} ${widthClass}`}>
          {/* top caret triangle pointing up at the label */}
          <span className={`${PANEL_CARET} left-1/2 -translate-x-1/2`} />
          {children}
        </div>
      </div>
    </div>
  )
}

/**
 * Language control, as two separate pieces:
 *  - a STATIC globe icon (pointer-events-none, not a button, no hover state)
 *  - a dropdown trigger showing the active code + chevron, opening a compact
 *    list containing ONLY `ID` and `ENG`.
 * Picking a code updates the language instantly, persists to localStorage and
 * closes the menu; outside click and Escape also close it.
 * Desktop renders it in the header bar; mobile renders it inside the drawer.
 */
function LangControl({ lang, onPick, open, setOpen }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open, setOpen])

  const pick = (code) => {
    onPick(code)
    setOpen(false)
  }

  return (
    <div ref={ref} className="flex shrink-0 items-center gap-2">
      <Globe size={20} strokeWidth={2} className="h-5 w-5 shrink-0 select-none pointer-events-none text-[#1E1E24]" aria-hidden="true" />

      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label="Pilih bahasa"
          className="relative flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-[13px] font-medium tracking-wider text-[#1E1E24] transition hover:border-[#33333B]"
        >
          {lang === 'id' ? 'ID' : 'ENG'}
          <ChevronDown size={14} className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </button>

        {open && (
          <div
            role="listbox"
            aria-label="Bahasa"
            className="absolute right-0 top-full z-50 mt-1.5 w-full min-w-[76px] rounded-lg border border-gray-200 bg-white py-1 shadow-lg"
          >
            {['id', 'en'].map((code) => {
              const active = code === lang
              return (
                <button
                  key={code}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => pick(code)}
                  className={`block w-full px-3 py-1.5 text-left text-[13px] font-medium tracking-wider ${
                    active ? 'bg-blue-50/50 text-[#2563EB]' : 'text-[#1E1E24] hover:bg-gray-100'
                  }`}
                >
                  {code === 'id' ? 'ID' : 'ENG'}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default function Header() {
  const [openMenu, setOpenMenu] = useState(null) // 'convert' | 'all' | null
  const { lang, t, toolName } = useT()
  const [langOpen, setLangOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [pastHero, setPastHero] = useState(false)
  const closeTimer = useRef(null)
  const location = useLocation()
  const navigate = useNavigate()

  const megaTriggerRef = useRef(null)
  const megaPanelRef = useRef(null)
  const [megaCaret, setMegaCaret] = useState(null)

  useEffect(() => {
    setOpenMenu(null)
    setMobileOpen(false)
    setLangOpen(false)
  }, [location.pathname])

  /* the drawer covers the whole viewport, so the page behind it must not scroll */
  useEffect(() => {
    if (!mobileOpen) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [mobileOpen])

  /*
   * On the landing page the bar starts transparent over the hero and turns solid
   * as soon as the welcome heading scrolls underneath it. Everywhere else it is solid
   * from the first pixel, so no workspace ever sits under header text.
   * Re-measured on scroll, resize, orientation change and route change, so
   * flipping device sizes in DevTools stays correct without a reload.
   */
  const onHome = location.pathname === '/'
  useEffect(() => {
    if (!onHome) {
      setPastHero(false)
      return undefined
    }
    const check = () => {
      const anchor = document.querySelector('[data-header-solid-anchor]')
      setPastHero(anchor ? anchor.getBoundingClientRect().top <= barHeight() : window.scrollY > 160)
    }
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    window.addEventListener('orientationchange', check)
    return () => {
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
      window.removeEventListener('orientationchange', check)
    }
  }, [onHome, location.pathname])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      setOpenMenu(null)
      setLangOpen(false)
      setMobileOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // caret sits under the "ALL PDF TOOLS" label even though the panel is viewport-centred
  useLayoutEffect(() => {
    if (openMenu !== 'all') return
    const place = () => {
      const tr = megaTriggerRef.current?.getBoundingClientRect()
      const pr = megaPanelRef.current?.getBoundingClientRect()
      if (!tr || !pr) return
      setMegaCaret(Math.max(24, Math.min(pr.width - 24, tr.left + tr.width / 2 - pr.left)))
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [openMenu])

  const open = (name) => {
    clearTimeout(closeTimer.current)
    setOpenMenu(name)
  }
  const scheduleClose = () => {
    clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => setOpenMenu(null), 150)
  }

  /*
   * Switching language also swaps the URL slug, so /gabung-pdf becomes
   * /merge-pdf in place. Shared slugs (/, /faq, /ocr-pdf) just stay put.
   */
  const pickLang = (code) => {
    setStoredLang(code)
    const { key } = routeFromPath(location.pathname)
    if (!key) return
    const next = hrefFor(key, code)
    if (next !== location.pathname) navigate(next, { replace: true })
  }
  /* completion screen anywhere in the app => the bar loses its red active item */
  const activeTone = useDownloadStage() ? NAV_NEUTRAL : NAV_ACTIVE

  const navLinkClass = ({ isActive }) => `${NAV_TEXT} ${isActive ? activeTone : NAV_IDLE}`

  const solid = !onHome || pastHero || mobileOpen

  /*
   * Fixed, not sticky: a sticky bar still occupies layout, which is what made
   * the logo and the hamburger jump up and clip when the viewport changed size.
   * Inner pages get a matching spacer in App.jsx; the landing hero sits behind
   * this bar on purpose.
   */
  return (
    <header
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
      className={`fixed left-0 right-0 top-0 z-50 w-full max-w-full transition-all duration-300 ${
        solid
          ? 'border-b border-gray-200/80 bg-white/95 shadow-sm backdrop-blur-md'
          : 'border-transparent bg-transparent shadow-none'
      }`}
    >
      <div className={`flex w-full items-center gap-2 px-6 ${BAR_CLASS}`}>
        {/* on the landing page the logo has nothing to go back to, so it stays inert */}
        {location.pathname === '/' ? (
          <span className="mr-3 flex shrink-0 cursor-default items-center">
            <img src={logoUrl} alt="ByteDoc" className={LOGO_CLASS} />
          </span>
        ) : (
          <Link to="/" className="mr-3 flex shrink-0 items-center" aria-label="ByteDoc home">
            <img src={logoUrl} alt="ByteDoc" className={LOGO_CLASS} />
          </Link>
        )}

        <nav className="ml-3 hidden min-w-0 flex-1 items-center gap-2 self-stretch xl:ml-4 xl:flex xl:gap-3 2xl:ml-8 2xl:gap-6">
          {NAV_ITEMS.map((item) => {
            if (item.dropdown === 'convert') {
              return (
                <HoverMenu
                  key={item.key}
                  label={t(item.key)}
                  open={openMenu === 'convert'}
                  onOpen={() => open('convert')}
                  onClose={scheduleClose}
                  widthClass="min-w-[540px] p-7"
                  activeTone={activeTone}
                >
                  <div className="grid grid-cols-2 gap-10">
                    {CONVERT_COLUMNS.map((col) => (
                      <div key={col.titleKey}>
                        <div className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-500">{t(col.titleKey)}</div>
                        <ul className="space-y-0.5">
                          {col.tools.map((tool) => (
                            <li key={tool.id}>
                              <MenuItem tool={tool} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </HoverMenu>
              )
            }

            if (item.dropdown === 'all') {
              return (
                <div key={item.key} className="relative flex h-full items-center" onMouseEnter={() => open('all')} onMouseLeave={scheduleClose}>
                  <button
                    ref={megaTriggerRef}
                    type="button"
                    onClick={() => (openMenu === 'all' ? setOpenMenu(null) : open('all'))}
                    aria-expanded={openMenu === 'all'}
                    className={`flex items-center gap-1.5 ${NAV_TEXT} ${openMenu === 'all' ? activeTone : NAV_IDLE}`}
                  >
                    {t(item.key)}
                    <ChevronDown size={16} className={`transition-transform duration-200 ${openMenu === 'all' ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              )
            }

            // plain links, including STUDIO FOTO / PHOTO STUDIO, which has no chevron
            return (
              <NavLink key={item.key} to={item.toolKey ? hrefFor(item.toolKey, lang) : item.route} className={navLinkClass}>
                {t(item.key)}
              </NavLink>
            )
          })}
        </nav>

        <div className="ml-auto flex h-full shrink-0 items-center gap-1">
          {/* desktop-only, matching the drawer boundary so tablet never gets two controls */}
          <div className="hidden xl:flex">
            <LangControl lang={lang} onPick={pickLang} open={langOpen} setOpen={setLangOpen} />
          </div>

          <div className="xl:hidden">
            <MenuMorph open={mobileOpen} onClick={() => setMobileOpen((v) => !v)} label={t('drawer.menu')} />
          </div>
        </div>
      </div>

      {/* Mega panel: same drop distance, surface, padding and caret as the two dropdowns */}
      <div
        ref={megaPanelRef}
        onMouseEnter={() => open('all')}
        onMouseLeave={scheduleClose}
        className={`absolute left-1/2 ${PANEL_DROP} z-40 hidden w-max max-w-[calc(100%-2rem)] -translate-x-1/2 transition-all duration-200 xl:block ${
          openMenu === 'all' ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'
        }`}
      >
        <div className={`${PANEL_SURFACE} px-9 py-8`}>
          {megaCaret != null && (
            <span
              className={PANEL_CARET}
              style={{ left: megaCaret, marginLeft: -8 }}
            />
          )}
          <MegaMenu />
        </div>
      </div>

      {/* Mobile menu: full-screen, single column, grouped like the mega menu */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('drawer.menu')}
          className="fixed inset-0 z-50 flex h-dvh w-full flex-col bg-white xl:hidden"
        >
          <div className={`flex shrink-0 items-center justify-between border-b border-gray-100 px-5 ${BAR_CLASS}`}>
            <Link to="/" onClick={() => setMobileOpen(false)} aria-label="ByteDoc home" className="flex items-center">
              <img src={logoUrl} alt="ByteDoc" className={LOGO_CLASS} />
            </Link>

            {/* language switch sits in the same row, immediately left of the morphing X */}
            <div className="flex items-center gap-3">
              <LangSegment lang={lang} onPick={pickLang} />
              <MenuMorph open={mobileOpen} onClick={() => setMobileOpen(false)} label={t('drawer.close')} />
            </div>
          </div>

          <nav className="flex-1 space-y-7 overflow-y-auto px-6 py-5">
            {MOBILE_GROUPS.map((group, gi) => (
              <div key={group.key} className="drawer-in" style={{ animationDelay: `${Math.min(gi * 30, 300)}ms` }}>
                <h3 className="mb-3 text-[12px] font-bold uppercase tracking-wider text-gray-400">{t(group.key)}</h3>
                <ul className="flex flex-col space-y-3">
                  {group.tools.map((tool) => {
                    const name = <span className="text-[15.5px] font-semibold">{toolName(tool)}</span>

                    /* disabled for V1: visible with a SOON badge, never a route */
                    if (tool.comingSoon) {
                      return (
                        <li key={tool.id} className="drawer-in" style={drawerDelay(tool.id)}>
                          <div
                            aria-disabled="true"
                            className="flex min-h-[40px] select-none items-center justify-between gap-3 opacity-45 grayscale"
                          >
                            <span className="flex min-w-0 items-center gap-3 text-[#1E293B]">
                              <ToolBadge tool={tool} size={14} />
                              {name}
                            </span>
                            <SoonPill />
                          </div>
                        </li>
                      )
                    }

                    return (
                      <li key={tool.id} className="drawer-in" style={drawerDelay(tool.id)}>
                        <NavLink
                          to={toolHref(tool, lang)}
                          onClick={() => setMobileOpen(false)}
                          className={({ isActive }) =>
                            `flex min-h-[40px] items-center justify-between gap-3 ${
                              isActive ? 'text-[#2563EB]' : 'text-[#1E293B]'
                            }`
                          }
                        >
                          <span className="flex min-w-0 items-center gap-3">
                            <ToolBadge tool={tool} size={14} />
                            {name}
                          </span>
                        </NavLink>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </div>
      )}
    </header>
  )
}
