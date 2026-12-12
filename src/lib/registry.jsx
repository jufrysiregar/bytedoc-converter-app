import {
  ScanText,
  Combine,
  Scissors,
  FileMinus,
  FileOutput,
  LayoutGrid,
  Camera,
  Archive,
  Wrench,
  Image as ImageIcon,
  FileType2,
  Table2,
  Code2,
  FileText,
  Eraser,
  RotateCw,
  Hash,
  Droplets,
  BoxSelect,
  PenTool,
  Lock,
  Unlock,
  Highlighter,
  GitCompareArrows,
  Presentation,
} from 'lucide-react'

/** Badge colours used by the CONVERT PDF dropdown and the mega-menu. */
export const TONES = {
  amber: 'bg-amber-100 text-amber-600',
  blue: 'bg-blue-100 text-blue-600',
  green: 'bg-emerald-100 text-emerald-600',
  orange: 'bg-orange-100 text-orange-600',
  red: 'bg-blue-100 text-blue-600',
  purple: 'bg-purple-100 text-purple-600',
  indigo: 'bg-indigo-100 text-indigo-600',
  magenta: 'bg-fuchsia-100 text-fuchsia-600',
  steel: 'bg-sky-100 text-sky-700',
  slate: 'bg-slate-100 text-slate-600',
}

export const CATEGORIES = [
  { id: 'organize', label: 'Organize PDF', tone: 'orange' },
  { id: 'optimize', label: 'Optimize PDF', tone: 'green' },
  { id: 'convertTo', label: 'Convert to PDF', tone: 'amber' },
  { id: 'convertFrom', label: 'Convert from PDF', tone: 'indigo' },
  { id: 'photo', label: 'Photo Studio', tone: 'red' },
  { id: 'edit', label: 'Edit PDF', tone: 'purple' },
  { id: 'security', label: 'PDF Security', tone: 'steel' },
]

/** The 6 columns of "ALL PDF TOOLS" (Photo Studio lives in its own dropdown). */
export const MEGA_COLUMNS = ['organize', 'optimize', 'convertTo', 'convertFrom', 'edit', 'security']

/** Home-page filter pills. */
export const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'organize', label: 'Organize' },
  { id: 'optimize', label: 'Optimize' },
  { id: 'convert', label: 'Convert', members: ['convertTo', 'convertFrom'] },
  { id: 'photo', label: 'Photo Studio' },
  { id: 'editsecurity', label: 'Edit & Security', members: ['edit', 'security'] },
]

export const TOOLS = [
  // ORGANIZE PDF
  { id: 'merge-pdf', route: '/merge-pdf', name: 'Merge PDF', desc: 'Combine multiple PDFs into one, reorder by dragging.', cat: 'organize', icon: Combine, tone: 'orange', accept: '.pdf', multiple: true, heroTitle: 'Merge PDF files', selectLabel: 'Select PDF files', dropHint: 'or drop PDFs here' },
  { id: 'split-pdf', route: '/split-pdf', name: 'Split PDF', desc: 'Split by page ranges like 1-3,5,8-10 or burst every page.', cat: 'organize', icon: Scissors, tone: 'orange', accept: '.pdf', multiple: false, heroTitle: 'Split PDF file', selectLabel: 'Select PDF file', dropHint: 'or drop a PDF here' },
  { id: 'remove-pages', route: '/remove-pages', name: 'Remove Pages', desc: 'Click pages to delete them, download the cleaned PDF.', cat: 'organize', icon: FileMinus, tone: 'orange', accept: '.pdf', multiple: false },
  { id: 'extract-pages', route: '/extract-pages', name: 'Extract Pages', desc: 'Pick pages into a new PDF or a ZIP of single pages.', cat: 'organize', icon: FileOutput, tone: 'orange', accept: '.pdf', multiple: false },
  { id: 'organize-pdf', route: '/organize-pdf', name: 'Organize PDF', desc: 'Reorder, rotate and delete pages visually.', cat: 'organize', icon: LayoutGrid, tone: 'orange', accept: '.pdf', multiple: false },
  { id: 'scan-to-pdf', route: '/scan-to-pdf', name: 'Scan to PDF', desc: 'Capture pages with your camera and compile a PDF.', cat: 'organize', icon: Camera, tone: 'orange', accept: null, multiple: false },
  // OPTIMIZE PDF
  { id: 'compress-pdf', route: '/compress-pdf', name: 'Compress PDF', desc: 'Presets or an exact target size in KB/MB.', cat: 'optimize', icon: Archive, tone: 'green', accept: '.pdf', multiple: false, heroTitle: 'Compress PDF file', selectLabel: 'Select PDF file', dropHint: 'or drop a PDF here' },
  { id: 'repair-pdf', route: '/repair-pdf', name: 'Repair PDF', desc: 'Re-parse and re-serialize a damaged PDF structure.', cat: 'optimize', icon: Wrench, tone: 'green', accept: '.pdf', multiple: false, comingSoon: true },
  { id: 'ocr-pdf', route: '/ocr-pdf', name: 'OCR PDF', desc: 'Recognize text from scanned PDFs/images (ENG + IND).', cat: 'optimize', icon: ScanText, tone: 'green', accept: '.pdf,image/*', multiple: false, comingSoon: true },
  // CONVERT TO PDF
  { id: 'jpg-to-pdf', route: '/jpg-to-pdf', name: 'JPG to PDF', desc: 'Images to PDF with orientation, page size & margins.', cat: 'convertTo', icon: FileType2, tone: 'amber', accept: 'image/jpeg,image/png,image/webp', multiple: true, heroTitle: 'JPG to PDF', selectLabel: 'Select JPG images', dropHint: 'or drop JPG images here' },
  { id: 'word-to-pdf', route: '/word-to-pdf', name: 'WORD to PDF', desc: 'Word documents (.docx) to PDF via in-browser rendering.', cat: 'convertTo', icon: FileText, tone: 'blue', accept: '.docx', multiple: true },
  { id: 'powerpoint-to-pdf', route: '/powerpoint-to-pdf', name: 'POWERPOINT to PDF', desc: 'Slides to PDF with text, tables and images.', cat: 'convertTo', icon: Presentation, tone: 'orange', accept: '.pptx', multiple: true, heroTitle: 'PowerPoint to PDF', selectLabel: 'Select PPTX files', dropHint: 'or drop decks here' },
  { id: 'excel-to-pdf', route: '/excel-to-pdf', name: 'EXCEL to PDF', desc: 'Excel/CSV sheets to clean styled PDF tables.', cat: 'convertTo', icon: Table2, tone: 'green', accept: '.xlsx,.xls,.csv', multiple: true },
  { id: 'html-to-pdf', route: '/html-to-pdf', name: 'HTML to PDF', desc: 'Paste HTML/CSS and export an A4/Letter PDF.', cat: 'convertTo', icon: Code2, tone: 'orange', accept: '.html,.htm', multiple: false },
  // CONVERT FROM PDF
  { id: 'pdf-to-jpg', route: '/pdf-to-jpg', name: 'PDF to JPG', desc: 'Pages to JPG/PNG at 150 or 300 DPI.', cat: 'convertFrom', icon: ImageIcon, tone: 'amber', accept: '.pdf', multiple: false },
  { id: 'pdf-to-word', route: '/pdf-to-word', name: 'PDF to WORD', desc: 'Editable .docx with headings and paragraphs.', cat: 'convertFrom', icon: FileText, tone: 'blue', accept: '.pdf', multiple: true, heroTitle: 'PDF to Word', selectLabel: 'Select PDF files', dropHint: 'or drop PDFs here' },
  { id: 'pdf-to-powerpoint', route: '/pdf-to-powerpoint', name: 'PDF to POWERPOINT', desc: 'One widescreen slide per PDF page.', cat: 'convertFrom', icon: Presentation, tone: 'orange', accept: '.pdf', multiple: true, heroTitle: 'PDF to PowerPoint', selectLabel: 'Select PDF files', dropHint: 'or drop PDFs here' },
  { id: 'pdf-to-excel', route: '/pdf-to-excel', name: 'PDF to EXCEL', desc: 'Tables rebuilt into an .xlsx workbook.', cat: 'convertFrom', icon: Table2, tone: 'green', accept: '.pdf', multiple: true, heroTitle: 'PDF to Excel', selectLabel: 'Select PDF files', dropHint: 'or drop PDFs here' },
  { id: 'pdf-to-pdfa', route: '/pdf-to-pdfa', name: 'PDF to PDF/A', desc: 'Archival PDF/A conversion, module in preparation.', cat: 'convertFrom', icon: Archive, tone: 'steel', accept: '.pdf', multiple: false, comingSoon: true },
  // PHOTO STUDIO, one all-in-one editor (background → crop/resize → compression)
  { id: 'photo-studio', route: '/photo-studio', name: 'Photo Studio', desc: 'Replace the background, crop to formal sizes and compress to a KB target in one pass.', cat: 'photo', icon: Eraser, tone: 'red', accept: 'image/jpeg,image/png,image/webp', multiple: false, heroTitle: 'Photo Studio', selectLabel: 'Select Photo', dropHint: 'or drop a JPG, PNG or WebP here' },
  // EDIT PDF
  { id: 'rotate-pdf', route: '/rotate-pdf', name: 'Rotate PDF', desc: 'Rotate all pages or single thumbnails 90°/180°.', cat: 'edit', icon: RotateCw, tone: 'purple', accept: '.pdf', multiple: false },
  { id: 'page-numbers', route: '/page-numbers', name: 'Add Page Numbers', desc: 'Position, start value, size and format.', cat: 'edit', icon: Hash, tone: 'purple', accept: '.pdf', multiple: false },
  { id: 'watermark-pdf', route: '/watermark-pdf', name: 'Add Watermark', desc: 'Text watermark with opacity, angle, diagonal or tiled.', cat: 'edit', icon: Droplets, tone: 'magenta', accept: '.pdf', multiple: false },
  { id: 'crop-pdf', route: '/crop-pdf', name: 'Crop PDF', desc: 'Drag a crop box to trim page margins.', cat: 'edit', icon: BoxSelect, tone: 'purple', accept: '.pdf', multiple: false },
  { id: 'sign-pdf', route: '/sign-pdf', name: 'Sign PDF & Forms', desc: 'Draw/upload signature, place it, fill AcroForm fields.', cat: 'edit', icon: PenTool, tone: 'magenta', accept: '.pdf', multiple: false },
  { id: 'pdf-to-markdown', route: '/pdf-to-markdown', name: 'PDF to Markdown', desc: 'Structured .md with live preview, copy & download.', cat: 'edit', icon: FileText, tone: 'indigo', accept: '.pdf', multiple: false },
  // PDF SECURITY (Redact and Compare are separate tools now)
  { id: 'protect-pdf', route: '/protect-pdf', name: 'Protect PDF', desc: 'Encrypt with a password (AES-256).', cat: 'security', icon: Lock, tone: 'steel', accept: '.pdf', multiple: false },
  { id: 'unlock-pdf', route: '/unlock-pdf', name: 'Unlock PDF', desc: 'Decrypt a password PDF you own the password for.', cat: 'security', icon: Unlock, tone: 'steel', accept: '.pdf', multiple: false },
  { id: 'redact-pdf', route: '/redact-pdf', name: 'Redact PDF', desc: 'Black out sensitive areas and flatten pages permanently.', cat: 'security', icon: Highlighter, tone: 'steel', accept: '.pdf', multiple: false, heroTitle: 'Redact PDF file', selectLabel: 'Select PDF file', dropHint: 'or drop a PDF here' },
  { id: 'compare-pdf', route: '/compare-pdf', name: 'Compare PDF', desc: 'Side-by-side text diff between two documents.', cat: 'security', icon: GitCompareArrows, tone: 'steel', accept: '.pdf', multiple: true },
]

/** Header: the two columns of the CONVERT PDF dropdown (10 labels, reference order). */
export const NAV_CONVERT_PDF = {
  to: ['jpg-to-pdf', 'word-to-pdf', 'powerpoint-to-pdf', 'excel-to-pdf', 'html-to-pdf'],
  from: ['pdf-to-jpg', 'pdf-to-word', 'pdf-to-powerpoint', 'pdf-to-excel', 'pdf-to-pdfa'],
}

/**
 * V1 ships browser-only tools. The tools marked `comingSoon` need a server or an AI
 * engine (PDF repair, OCR, Office-format converters, and PDF/A), so they stay
 * VISIBLE but greyed out and non-clickable in every
 * surface, and their routes render a notice instead of a dropzone.
 * Flipping `comingSoon` back off is the only change needed to re-enable one.
 */
export const WORKING_TOOLS = TOOLS.filter((t) => !t.comingSoon)
export const COMING_SOON_TOOLS = TOOLS.filter((t) => t.comingSoon)

export function toolsByCategory(cat) {
  return TOOLS.filter((t) => t.cat === cat)
}

export function getTool(id) {
  return TOOLS.find((t) => t.id === id)
}

export function toolsByIds(ids) {
  return ids.map(getTool).filter(Boolean)
}

/**
 * Copy for the open initial tool screen (no giant dropzone box).
 * Tools may override any field in their registry entry; everything else is
 * derived from the accept spec + multiple flag so every tool reads naturally.
 */
export function uploadCopy(tool) {
  if (!tool) return { heroTitle: 'ByteDoc', heroSub: '', selectLabel: 'Select files', dropHint: 'or drop files here' }
  const accept = String(tool.accept || '').toLowerCase()
  const isPdf = accept.includes('.pdf')
  const isImg = accept.includes('image/')
  const multi = Boolean(tool.multiple)

  let noun = multi ? 'files' : 'file'
  let hint = multi ? 'files' : 'this file'
  if (isPdf && isImg) {
    noun = multi ? 'PDF or image files' : 'PDF or image'
    hint = 'files'
  } else if (isPdf) {
    noun = multi ? 'PDF files' : 'PDF file'
    hint = multi ? 'PDFs' : 'a PDF'
  } else if (isImg) {
    noun = multi ? 'JPG images' : 'photo'
    hint = multi ? 'JPG images' : 'a photo'
  } else if (accept.includes('.docx')) {
    noun = 'Word document'
    hint = 'a .docx file'
  } else if (accept.includes('.xlsx')) {
    noun = 'spreadsheet'
    hint = 'a spreadsheet'
  }

  return {
    heroTitle: tool.heroTitle || tool.name,
    heroSub: tool.heroSub || tool.desc,
    selectLabel: tool.selectLabel || `Select ${noun}`,
    dropHint: tool.dropHint || `or drop ${hint} here`,
  }
}
