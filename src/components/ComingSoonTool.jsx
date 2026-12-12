import { Link } from 'react-router-dom'
import { Construction, Home } from 'lucide-react'
import { getTool } from '../lib/registry.jsx'
import { useT } from '../lib/i18n.js'

/**
 * Notice rendered instead of a workspace for the 9 tools disabled in V1
 * (they need a server or an AI engine). Reached only by typing the URL, because
 * every menu and card that points here is greyed out and non-clickable.
 * Deliberately NOT the tool workspace shell: no upload area, no file picker, no
 * processing panel, just a notice card.
 */
export default function ComingSoonTool({ toolId }) {
  const tool = getTool(toolId)
  const { t, toolName } = useT()

  return (
    <div className="flex flex-1 items-center justify-center px-6 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100">
          <Construction size={22} className="text-slate-500" />
        </span>

        <h1 className="mt-4 text-xl font-bold tracking-tight text-[#33333B]">{toolName(tool)}</h1>
        <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t('ui.soon')}</p>

        <p className="mt-4 text-sm leading-relaxed text-[#47474F]">{t('soon.body')}</p>

        <Link
          to="/"
          className="btn-brand mt-6 inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold"
        >
          <Home size={16} />
          {t('ui.backHome')}
        </Link>
      </div>
    </div>
  )
}
