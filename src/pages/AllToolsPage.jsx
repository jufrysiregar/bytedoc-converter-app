import { Link } from 'react-router-dom'
import { CATEGORIES, toolsByCategory } from '../lib/registry.jsx'
import { toolHref } from '../lib/routes.js'
import { useT } from '../lib/i18n.js'

export default function AllToolsPage() {
  const { t: tr, lang } = useT()
  const soonLabel = tr('ui.soon')
  return (
    <div className="w-full px-6 py-10 lg:px-10">
      <h1 className="text-3xl font-extrabold tracking-tight text-ink-900">All Tools</h1>
      <div className="mt-8 space-y-10">
        {CATEGORIES.map((cat) => (
          <section key={cat.id}>
            <h2 className="mb-4 border-b border-slate-200 pb-2 text-sm font-bold uppercase tracking-widest text-blue-700">
              {cat.label}
            </h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {toolsByCategory(cat.id).map((t) => {
                const body = (
                  <>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-600/10 group-hover:bg-blue-600">
                      <t.icon size={19} className="text-blue-600 group-hover:text-white" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-ink-900">{t.name}</div>
                      <div className="mt-0.5 text-xs leading-relaxed text-slate-500">{t.desc}</div>
                    </div>
                  </>
                )
                if (t.comingSoon) {
                  return (
                    <div
                      key={t.id}
                      aria-disabled="true"
                      className="relative flex select-none items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 opacity-50 grayscale cursor-not-allowed"
                    >
                      <span className="absolute right-3 top-3 z-10 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        {soonLabel}
                      </span>
                      {body}
                    </div>
                  )
                }
                return (
                  <Link
                    key={t.id}
                    to={toolHref(t, lang)}
                    className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-blue-200 hover:shadow-md"
                  >
                    {body}
                  </Link>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
