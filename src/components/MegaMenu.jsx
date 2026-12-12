import { Link } from 'react-router-dom'
import { CATEGORIES, MEGA_COLUMNS, toolsByCategory } from '../lib/registry.jsx'
import { toolHref } from '../lib/routes.js'
import { useT } from '../lib/i18n.js'
import ToolBadge from './ToolBadge.jsx'

/**
 * "SEMUA ALAT / ALL TOOLS" mega-menu body: 6 columns of working PDF tools.
 * The floating panel chrome + caret are rendered by Header (it owns positioning).
 * Section titles, tool names and hrefs follow the active language.
 */
export default function MegaMenu() {
  const { lang, t, categoryLabel, toolName } = useT()
  return (
    <div className="grid grid-cols-2 gap-x-7 gap-y-6 md:grid-cols-3 xl:grid-cols-6 xl:gap-x-9">
      {MEGA_COLUMNS.map((catId) => {
        const cat = CATEGORIES.find((c) => c.id === catId)
        const tools = toolsByCategory(catId)
        return (
          <div key={catId} className="min-w-0">
            <div className="mb-4 text-xs font-bold uppercase tracking-wider text-gray-500">{categoryLabel(cat)}</div>
            <ul className="space-y-1">
              {tools.map((tool) => (
                <li key={tool.id} className="min-w-0">
                  {tool.comingSoon ? (
                    <div
                      aria-disabled="true"
                      className="flex min-w-0 select-none items-center gap-3 rounded-lg px-1.5 py-1.5 opacity-45 grayscale cursor-not-allowed"
                    >
                      <ToolBadge tool={tool} />
                      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] leading-snug font-semibold text-slate-700">
                        {toolName(tool)}
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          {t('ui.soon')}
                        </span>
                      </span>
                    </div>
                  ) : (
                    <Link to={toolHref(tool, lang)} className="group flex min-w-0 items-center gap-3 rounded-lg px-1.5 py-1.5">
                      <ToolBadge tool={tool} />
                      <span className="min-w-0 text-[13.5px] leading-snug font-semibold text-slate-700 transition-colors group-hover:text-crimson-500">
                        {toolName(tool)}
                      </span>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
