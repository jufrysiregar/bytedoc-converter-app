import { FileText, Image as ImageIcon, Presentation, Table2 } from 'lucide-react'
import FileCard from './FileCard.jsx'
import { formatBytes, extOf } from '../lib/files.js'

/**
 * Format identity for the office/image converters: a coloured extension pill over
 * a document sheet, so a stack of .xlsx / .docx / .pptx files reads at a glance.
 */
const FORMATS = {
  xls: { tone: '#15803D', icon: Table2, label: 'XLS' },
  xlsx: { tone: '#15803D', icon: Table2, label: 'XLSX' },
  csv: { tone: '#15803D', icon: Table2, label: 'CSV' },
  doc: { tone: '#2563EB', icon: FileText, label: 'DOC' },
  docx: { tone: '#2563EB', icon: FileText, label: 'DOCX' },
  ppt: { tone: '#EA580C', icon: Presentation, label: 'PPT' },
  pptx: { tone: '#EA580C', icon: Presentation, label: 'PPTX' },
  jpg: { tone: '#2563EB', icon: ImageIcon, label: 'JPG' },
  jpeg: { tone: '#2563EB', icon: ImageIcon, label: 'JPEG' },
  png: { tone: '#2563EB', icon: ImageIcon, label: 'PNG' },
  webp: { tone: '#2563EB', icon: ImageIcon, label: 'WEBP' },
}

const FALLBACK = { tone: '#2563EB', icon: FileText, label: 'FILE' }

function formatOf(name) {
  return FORMATS[extOf(name)] || { ...FALLBACK, label: (extOf(name) || 'FILE').toUpperCase() }
}

/** The sheet frame inside the card: extension pill above the format icon. */
function SheetFrame({ file, thumb }) {
  const fmt = formatOf(file.name)
  const Icon = fmt.icon
  return (
    <div className="flex h-[132px] w-[104px] flex-col items-center justify-center gap-2 rounded-md border border-gray-200/90 bg-[#F8FAFC]">
      <span
        className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
        style={{ backgroundColor: fmt.tone }}
      >
        {fmt.label}
      </span>
      {thumb ? (
        <img src={thumb} alt="" className="h-[74px] w-[92px] rounded-sm object-cover shadow-sm" />
      ) : (
        <Icon size={30} style={{ color: fmt.tone }} aria-hidden="true" />
      )}
    </div>
  )
}

/**
 * Card grid used by the Office/image converters. One card per file, hover shows the
 * exact size, and the corner × removes just that file.
 */
export default function DocumentFileCards({ files = [], onRemove, thumbs = [], sortable = false }) {
  return (
    <div className="flex flex-wrap items-center justify-center content-center gap-6">
      {files.map((file, i) => (
        <FileCard
          key={`${file.name}-${i}`}
          sheet={<SheetFrame file={file} thumb={thumbs[i]} />}
          label={file.name}
          info={formatBytes(file.size)}
          cardClass="h-[250px] w-[185px] sm:w-[205px]"
          onRemove={onRemove ? () => onRemove(i) : undefined}
          handleProps={sortable ? { draggable: true } : undefined}
        />
      ))}
    </div>
  )
}
