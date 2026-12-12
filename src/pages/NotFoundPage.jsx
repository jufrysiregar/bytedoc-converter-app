import { Link } from 'react-router-dom'
import { FileQuestion } from 'lucide-react'

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center px-6 text-center">
      <FileQuestion size={48} className="text-slate-300" />
      <h1 className="mt-4 text-2xl font-extrabold text-ink-900">Tool not found</h1>
      <p className="mt-2 text-slate-500">That page doesn&apos;t exist. Pick one of the 27 tools instead.</p>
      <Link to="/" className="mt-6 rounded-lg btn-brand px-7 py-3 text-sm font-bold">
        Back to all tools
      </Link>
    </div>
  )
}
