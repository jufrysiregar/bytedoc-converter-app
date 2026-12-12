import { Suspense, lazy, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Header, { HEADER_PT } from './components/Header.jsx'
import Footer from './components/Footer.jsx'
import { TOOLS } from './lib/registry.jsx'
import { allToolPaths, hrefFor, pathsFor, routeFromPath } from './lib/routes.js'
import { useDocumentTitle } from './lib/seo.js'
import { setLang, useLang } from './lib/i18n.js'
import HomePage from './pages/HomePage.jsx'
import PhotoStudioPage from './pages/PhotoStudioPage.jsx'
import AllToolsPage from './pages/AllToolsPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import InfoPage from './pages/InfoPage.jsx'
import FaqPage from './pages/FaqPage.jsx'
import FeedbackPage from './pages/FeedbackPage.jsx'
import AboutPage from './pages/AboutPage.jsx'

const tool = (loader, props) => {
  const Comp = lazy(loader)
  return function ToolRoute() {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-[50vh] items-center justify-center">
            <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-slate-200 border-t-blue-600" />
          </div>
        }
      >
        <Comp {...(props || {})} />
      </Suspense>
    )
  }
}

const comingSoon = (toolId) => tool(() => import('./components/ComingSoonTool.jsx'), { toolId })

/**
 * The tools disabled for V1 are read from the registry, so this can never drift out
 * of sync with the greyed-out menu / card entries. Their routes render a notice
 * card instead of a workspace, so a typed URL never reaches an upload dropzone.
 */
const comingSoonScreen = (id) => ({ id, Screen: comingSoon(id) })

const MergePdf = tool(() => import('./tools/MergePdf.jsx'))
const SplitPdf = tool(() => import('./tools/SplitPdf.jsx'))
const RemovePages = tool(() => import('./tools/RemovePages.jsx'))
const ExtractPages = tool(() => import('./tools/ExtractPages.jsx'))
const OrganizePdf = tool(() => import('./tools/OrganizePdf.jsx'))
const ScanToPdf = tool(() => import('./tools/ScanToPdf.jsx'))
const CompressPdf = tool(() => import('./tools/CompressPdf.jsx'))
const JpgToPdf = tool(() => import('./tools/JpgToPdf.jsx'))
const PdfToJpg = tool(() => import('./tools/PdfToJpg.jsx'))
const DocxToPdf = tool(() => import('./tools/DocxToPdf.jsx'))
const XlsxToPdf = tool(() => import('./tools/XlsxToPdf.jsx'))
const HtmlToPdf = tool(() => import('./tools/HtmlToPdf.jsx'))
const PdfToMarkdown = tool(() => import('./tools/PdfToMarkdown.jsx'))
const PowerpointToPdf = tool(() => import('./tools/PowerpointToPdf.jsx'))
const PdfToWord = tool(() => import('./tools/PdfToWord.jsx'))
const PdfToPowerpoint = tool(() => import('./tools/PdfToPowerpoint.jsx'))
const PdfToExcel = tool(() => import('./tools/PdfToExcel.jsx'))
const ProtectPdf = tool(() => import('./tools/ProtectPdf.jsx'))
const UnlockPdf = tool(() => import('./tools/UnlockPdf.jsx'))
const RotatePdf = tool(() => import('./tools/RotatePdf.jsx'))
const PageNumbers = tool(() => import('./tools/PageNumbers.jsx'))
const WatermarkPdf = tool(() => import('./tools/WatermarkPdf.jsx'))
const CropPdf = tool(() => import('./tools/CropPdf.jsx'))
const SignPdf = tool(() => import('./tools/SignPdf.jsx'))
const redactModule = () => import('./tools/RedactComparePdf.jsx')
const RedactPdf = tool(() => redactModule().then((m) => ({ default: m.RedactTool })))
const ComparePdf = tool(() => redactModule().then((m) => ({ default: m.CompareTool })))

/** Screen per registry tool id; disabled tools fall back to the notice card. */
const TOOL_SCREENS = {
  'merge-pdf': MergePdf,
  'split-pdf': SplitPdf,
  'remove-pages': RemovePages,
  'extract-pages': ExtractPages,
  'organize-pdf': OrganizePdf,
  'scan-to-pdf': ScanToPdf,
  'compress-pdf': CompressPdf,
  'jpg-to-pdf': JpgToPdf,
  'pdf-to-jpg': PdfToJpg,
  'word-to-pdf': DocxToPdf,
  'excel-to-pdf': XlsxToPdf,
  'html-to-pdf': HtmlToPdf,
  'pdf-to-markdown': PdfToMarkdown,
  'powerpoint-to-pdf': PowerpointToPdf,
  'pdf-to-word': PdfToWord,
  'pdf-to-powerpoint': PdfToPowerpoint,
  'pdf-to-excel': PdfToExcel,
  'protect-pdf': ProtectPdf,
  'unlock-pdf': UnlockPdf,
  'rotate-pdf': RotatePdf,
  'page-numbers': PageNumbers,
  'watermark-pdf': WatermarkPdf,
  'crop-pdf': CropPdf,
  'sign-pdf': SignPdf,
  'redact-pdf': RedactPdf,
  'compare-pdf': ComparePdf,
  'photo-studio': PhotoStudioPage,
}

/**
 * Every tool is registered twice when its slug differs per language, so
 * /gabung-pdf and /merge-pdf both resolve to the same workspace.
 */
const TOOL_ROUTES = TOOLS.flatMap((tool) => {
  const pair = pathsFor(tool.id)
  const Screen = tool.comingSoon ? comingSoonScreen(tool.id).Screen : TOOL_SCREENS[tool.id]
  if (!Screen) return []
  const paths = pair.id === pair.en ? [pair.en] : [pair.en, pair.id]
  return paths.map((path) => ({ path, Screen }))
})

/** Old spellings keep working, and redirect to the slug of the current language. */
function LegacyTo({ toolKey }) {
  const lang = useLang()
  return <Navigate to={hrefFor(toolKey, lang)} replace />
}

/** Footer on the landing / info pages; tool workspaces (incl. /photo-studio) fill the viewport. */
const FOOTER_ROUTES = new Set([
  '/',
  ...['about', 'security', 'securityPrivacy', 'privacy', 'terms', 'faq', 'feedback'].flatMap((key) => {
    const pair = pathsFor(key)
    return pair.id === pair.en ? [pair.en] : [pair.id, pair.en]
  }),
  '/terms',
])
function ConditionalFooter() {
  const { pathname } = useLocation()
  return FOOTER_ROUTES.has(pathname) ? <Footer /> : null
}

/**
 * Tool workspaces own their own scrolling: the outer viewport is locked to the
 * exact window height with zero browser scrollbars (no fragile calc() math).
 * Landing / gallery / 404 pages keep normal document flow.
 */
const LOCKED_PATHS = new Set(allToolPaths())

export default function App() {
  const { pathname } = useLocation()
  const lang = useLang()
  const locked = LOCKED_PATHS.has(pathname)
  const isHome = pathname === '/'

  /* landing on a language-specific slug adopts that language (shared slugs do not) */
  useEffect(() => {
    const implied = routeFromPath(pathname).lang
    if (implied && implied !== lang) setLang(implied)
  }, [pathname, lang])

  useDocumentTitle(pathname, lang)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className={`flex max-w-full flex-col overflow-x-clip ${locked ? 'h-screen overflow-hidden' : 'min-h-screen w-full'}`}>
      <Header />
      {/*
       * The header is fixed now, so every route except the landing hero (which
       * deliberately sits behind the transparent bar) pads itself clear of it.
       */}
      <main className={`${locked ? 'flex min-h-0 flex-1 flex-col overflow-y-auto lg:overflow-hidden' : 'flex-1'} ${isHome ? '' : HEADER_PT}`}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/all-tools" element={<AllToolsPage />} />
          {/* info pages, in both language slugs; About and FAQ keep their own pages */}
          {['about', 'security', 'securityPrivacy', 'privacy', 'terms', 'faq', 'feedback'].flatMap((key) => {
            const pair = pathsFor(key)
            const Screen = key === 'about' ? AboutPage : key === 'faq' ? FaqPage : key === 'feedback' ? FeedbackPage : null
            const paths = pair.id === pair.en ? [pair.en] : [pair.en, pair.id]
            return paths.map((path) => (
              <Route
                key={path}
                path={path}
                element={Screen ? <Screen /> : <InfoPage pageId={key === 'securityPrivacy' ? 'security' : key} />}
              />
            ))
          })}
          {/* retired spelling kept alive: it now lives under the longer slug */}
          <Route path="/terms" element={<InfoPage pageId="terms" />} />
          {/* every tool, in both language slugs */}
          {TOOL_ROUTES.map(({ path, Screen }) => (
            <Route key={path} path={path} element={<Screen />} />
          ))}
          {/* legacy routes kept so old links & bookmarks never 404 */}
          <Route path="/docx-to-pdf" element={<LegacyTo toolKey="word-to-pdf" />} />
          <Route path="/xlsx-to-pdf" element={<LegacyTo toolKey="excel-to-pdf" />} />
          {/* every photo capability now lives in one editor */}
          {['/change-background', '/formal-photo-crop', '/compress-image', '/remove-background', '/change-background-color', '/crop-photo', '/photo-crop'].map((old) => (
            <Route key={old} path={old} element={<LegacyTo toolKey="photo-studio" />} />
          ))}
          <Route path="/redact-compare-pdf" element={<LegacyTo toolKey="redact-pdf" />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <ConditionalFooter />
    </div>
  )
}

