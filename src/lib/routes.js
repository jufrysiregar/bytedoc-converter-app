import { TOOLS } from './registry.jsx'

/**
 * Localized URL slugs.
 *
 * The registry keeps the English path as the canonical `route` (so existing
 * bookmarks, quick links and the viewport-lock set keep working); Indonesian
 * visitors get a native slug instead. Both spellings are registered in App.jsx,
 * and every link in the UI is resolved through this module so a href always
 * matches the language the visitor is reading.
 */
const ID_SLUGS = {
  'merge-pdf': '/gabung-pdf',
  'split-pdf': '/pisah-pdf',
  'remove-pages': '/hapus-halaman',
  'extract-pages': '/ambil-halaman',
  'organize-pdf': '/susun-ulang-pdf',
  'scan-to-pdf': '/pindai-ke-pdf',
  'compress-pdf': '/kompres-pdf',
  'repair-pdf': '/perbaiki-pdf',
  'protect-pdf': '/kunci-pdf',
  'unlock-pdf': '/buka-kunci-pdf',
  'redact-pdf': '/redaksi-pdf',
  'compare-pdf': '/bandingkan-pdf',
  'jpg-to-pdf': '/jpg-ke-pdf',
  'word-to-pdf': '/word-ke-pdf',
  'powerpoint-to-pdf': '/powerpoint-ke-pdf',
  'excel-to-pdf': '/excel-ke-pdf',
  'html-to-pdf': '/html-ke-pdf',
  'pdf-to-jpg': '/pdf-ke-jpg',
  'pdf-to-word': '/pdf-ke-word',
  'pdf-to-powerpoint': '/pdf-ke-powerpoint',
  'pdf-to-excel': '/pdf-ke-excel',
  'pdf-to-pdfa': '/pdf-ke-pdfa',
  'pdf-to-markdown': '/pdf-ke-markdown',
  'rotate-pdf': '/putar-pdf',
  'page-numbers': '/nomor-halaman',
  'watermark-pdf': '/tambah-watermark',
  'crop-pdf': '/potong-pdf',
  'sign-pdf': '/tanda-tangan-pdf',
  'photo-studio': '/studio-foto',
  /* ocr-pdf reads the same in both languages */
}

/** Non-tool pages, keyed by a stable route key. */
export const INFO_ROUTES = {
  home: { id: '/', en: '/' },
  about: { id: '/tentang', en: '/about' },
  security: { id: '/keamanan', en: '/security' },
  /* the footer's "Keamanan & Privasi" is the same security page under its own slug */
  securityPrivacy: { id: '/keamanan-privasi', en: '/security-privacy' },
  privacy: { id: '/kebijakan-privasi', en: '/privacy-policy' },
  terms: { id: '/syarat-ketentuan', en: '/terms-and-conditions' },
  faq: { id: '/faq', en: '/faq' },
  feedback: { id: '/pesan-masukan', en: '/feedback' },
}

/** Older spellings that must keep resolving, each pointing at a route key above. */
export const LEGACY_INFO_PATHS = {
  '/terms': 'terms',
}

const TOOL_BY_ID = Object.fromEntries(TOOLS.map((tool) => [tool.id, tool]))

/** Both spellings of one route key. */
export function pathsFor(key) {
  if (INFO_ROUTES[key]) return INFO_ROUTES[key]
  const tool = TOOL_BY_ID[key]
  if (!tool) return null
  return { id: ID_SLUGS[tool.id] || tool.route, en: tool.route }
}

/** The href to render for the active language. */
export function hrefFor(key, lang) {
  const pair = pathsFor(key)
  if (!pair) return '/'
  return lang === 'id' ? pair.id : pair.en
}

/** Convenience for registry entries. */
export function toolHref(tool, lang) {
  return hrefFor(tool?.id, lang)
}

/**
 * Which route key does a pathname belong to, and which language does its slug
 * imply? Shared slugs (`/`, `/faq`, `/ocr-pdf`) imply nothing, so the visitor's
 * stored preference survives.
 */
export function routeFromPath(pathname) {
  const clean = pathname.replace(/\/+$/, '') || '/'
  const keys = [...Object.keys(INFO_ROUTES), ...TOOLS.map((tool) => tool.id)]
  for (const key of keys) {
    const pair = pathsFor(key)
    if (!pair) continue
    if (clean === pair.id && clean === pair.en) return { key, lang: null }
    if (clean === pair.id) return { key, lang: 'id' }
    if (clean === pair.en) return { key, lang: 'en' }
  }
  /* retired spellings still belong to their page, and never change the language */
  if (LEGACY_INFO_PATHS[clean]) return { key: LEGACY_INFO_PATHS[clean], lang: null }
  return { key: null, lang: null }
}

/** Every path that belongs to a tool workspace, both languages. */
export function allToolPaths() {
  const out = []
  for (const tool of TOOLS) {
    const pair = pathsFor(tool.id)
    out.push(pair.en)
    if (pair.id !== pair.en) out.push(pair.id)
  }
  return out
}
