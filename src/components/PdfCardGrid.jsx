import FileCard from './FileCard.jsx'
import { FileText } from 'lucide-react'
import { formatBytes } from '../lib/files.js'
import { useT } from '../lib/i18n.js'

/**
 * Card grid for tools that take PDFs: one card per file with a live page-1
 * preview, and a hover pill carrying the exact size plus the page count.
 * Metadata comes in from the parent (which owns `usePdfMetaList`), so nothing
 * is parsed twice and no state is written during render.
 */
export default function PdfCardGrid({ files = [], meta = [], onRemove }) {
  const { t } = useT()

  return (
    <div className="flex flex-wrap items-center justify-center content-center gap-6">
      {files.map((file, i) => {
        const m = meta[i]
        const info = m?.error
          ? String(m.error)
          : m?.pages != null
            ? `${formatBytes(file.size)} · ${m.pages} ${t('ui.pagesShort')}`
            : formatBytes(file.size)
        return (
          <FileCard
            key={`${file.name}-${i}`}
            url={m?.thumb || undefined}
            glyph={(
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400">
                <FileText size={42} strokeWidth={1.5} />
                <span className="text-[11px] font-bold tracking-wider">PDF</span>
              </div>
            )}
            label={file.name}
            info={info}
            cardClass="h-[270px] w-[190px] sm:w-[215px]"
            frameClass="h-[195px] rounded-lg border border-gray-200/80 bg-[#F8FAFC]"
            onRemove={onRemove ? () => onRemove(i) : undefined}
          />
        )
      })}
    </div>
  )
}
