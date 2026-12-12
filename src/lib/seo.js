import { useEffect } from 'react'
import { getLang, t, toolName } from './i18n.js'
import { TOOLS } from './registry.jsx'
import { routeFromPath } from './routes.js'

const BRAND = 'ByteDoc'
const TOOL_BY_ID = Object.fromEntries(TOOLS.map((tool) => [tool.id, tool]))

/* the first pipe segment of each info page title reuses the page label */
const INFO_LABEL_KEYS = {
  about: 'about.title',
  security: 'footer.security',
  securityPrivacy: 'footer.securityPrivacy',
  privacy: 'footer.privacy',
  terms: 'title.termsLabel',
  faq: 'footer.faq',
  feedback: 'fb.title',
}

/* the second segment is a dedicated tagline key per page */
const INFO_TAGLINE_KEYS = {
  about: 'title.about',
  security: 'title.security',
  /* the footer's combined entry reuses the security page, so it shares its title */
  securityPrivacy: 'title.security',
  privacy: 'title.privacy',
  terms: 'title.terms',
  faq: 'title.faq',
  feedback: 'title.feedback',
}

/**
 * Resolve the tab title for a pathname in the given language.
 * Tools read `{name} | {tagline} | ByteDoc`; info pages read
 * `{page label} | {tagline} | ByteDoc`; the landing page gets its own line.
 * Unknown paths fall back to a plain brand title so a 404 never shows junk.
 */
export function titleForPath(pathname, lang = getLang()) {
  const clean = pathname.replace(/\/+$/, '') || '/'

  if (clean === '/') return `${BRAND} | ${t('title.home', lang)}`

  /* one resolver for every slug question, so retired spellings title correctly */
  const { key } = routeFromPath(clean)
  if (!key) return `${BRAND} | ${t('title.home', lang)}`

  if (INFO_LABEL_KEYS[key]) {
    return `${t(INFO_LABEL_KEYS[key], lang)} | ${t(INFO_TAGLINE_KEYS[key], lang)} | ${BRAND}`
  }

  const tool = TOOL_BY_ID[key]
  if (tool) return `${toolName(tool, lang)} | ${t(`tt.${tool.id}`, lang)} | ${BRAND}`

  return `${BRAND} | ${t('title.home', lang)}`
}

/**
 * Keeps document.title in sync with the route and the active language.
 * Call it once, in the router wrapper, so every page is covered.
 */
export function useDocumentTitle(pathname, lang = getLang()) {
  useEffect(() => {
    document.title = titleForPath(pathname, lang)
  }, [pathname, lang])
}
