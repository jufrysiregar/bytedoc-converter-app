import { useRef, useState } from 'react'
import { Inbox } from 'lucide-react'

/**
 * Drag-and-drop upload box with a crimson "Select files" button (spec §4).
 * Props: accept, multiple, onFiles(File[]), label, hint
 */
export default function Dropzone({ accept, multiple = false, onFiles, label, hint }) {
  const inputRef = useRef(null)
  const [dragOver, setDragOver] = useState(false)

  const filter = (list) => {
    const files = Array.from(list)
    if (!accept) return files
    const exts = accept
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
    return files.filter((f) =>
      exts.some((e) =>
        e.endsWith('/')
          ? f.type.startsWith(e.replace(/\*$/, ''))
          : e.startsWith('.')
            ? f.name.toLowerCase().endsWith(e) || f.type.includes(e.slice(1))
            : f.type === e
      )
    )
  }

  const emit = (list) => {
    const files = filter(list)
    if (files.length) onFiles(multiple ? files : [files[0]])
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        emit(e.dataTransfer.files)
      }}
      className={`w-full cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition-all sm:p-16 ${
        dragOver
          ? 'scale-[1.01] border-blue-500 bg-blue-50/60'
          : 'border-slate-300 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/40'
      }`}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
    >
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600/10">
        <Inbox size={30} className="text-blue-600" />
      </div>
      <div className="mt-5 text-lg font-bold text-ink-900">{label || 'Drag & drop files here'}</div>
      <p className="mt-1 text-sm text-slate-500">{hint || 'or'} </p>
      <button
        type="button"
        className="mt-4 rounded-lg btn-brand px-7 py-3 text-sm font-bold"
        onClick={(e) => {
          e.stopPropagation()
          inputRef.current?.click()
        }}
      >
        Select files
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={accept || undefined}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          emit(e.target.files)
          e.target.value = ''
        }}
      />
    </div>
  )
}
