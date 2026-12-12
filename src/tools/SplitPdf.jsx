import { useEffect, useMemo, useState } from 'react'
import JSZip from 'jszip'
import { Check, Grid3x3, MoveRight, Ruler } from 'lucide-react'
import ToolShell from '../components/ToolShell.jsx'
import FileCard from '../components/FileCard.jsx'
import { pdfBlob } from '../lib/pdfjs.js'
import { baseName, formatBytes } from '../lib/files.js'
import { tf, useT } from '../lib/i18n.js'
import { usePdfFile } from '../lib/hooks.js'
import { chunkGroups, formatRanges, mergeGroups, parseRanges, rangesToGroups } from '../lib/pageRanges.js'
import { buildPart, splitByMaxSize } from '../lib/splitSize.js'

const TABS = [
  { id: 'range', key: 'split.tabRange', icon: MoveRight },
  { id: 'pages', key: 'split.tabPages', icon: Grid3x3 },
  { id: 'size', key: 'split.tabSize', icon: Ruler },
]

function TabBar({ tab, setTab, t }) {
  return (
    <div className="-mx-8 -mt-7 mb-2 grid grid-cols-3 border-b border-gray-200 bg-white">
      {TABS.map((x) => {
        const active = x.id === tab
        const Icon = x.icon
        return (
          <button
            key={x.id}
            type="button"
            onClick={() => setTab(x.id)}
            aria-pressed={active}
            className={`relative flex flex-col items-center gap-1.5 px-2 py-3 text-[12.5px] font-semibold transition-colors ${
              active ? 'bg-white text-[#1E1E24]' : 'bg-slate-50/70 text-slate-500 hover:text-[#1E1E24]'
            }`}
          >
            {active && (
              <span className="absolute left-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white">
                <Check size={12} strokeWidth={3} />
              </span>
            )}
            <Icon size={20} className={active ? 'text-[#1E1E24]' : 'text-slate-400'} />
            {t(x.key)}
          </button>
        )
      })}
    </div>
  )
}

function Label({ children }) {
  return <span className="block text-[12px] font-bold uppercase tracking-wide text-slate-500">{children}</span>
}

function Info({ children }) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-[#90CAF9] bg-[#E8F4FD] p-3.5 text-[13px] leading-relaxed text-[#1E293B]">
      <span className="mt-0.5 shrink-0 text-[#1976D2]">
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="10" cy="10" r="8.2" />
          <path d="M10 9v5M10 6.2v.2" strokeLinecap="round" />
        </svg>
      </span>
      <p>{children}</p>
    </div>
  )
}

function ModeButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex-1 rounded-lg px-3 py-2 text-[13px] transition-colors ${
        active ? 'border-2 border-[#2563EB] bg-white font-semibold text-[#2563EB]' : 'border border-transparent bg-gray-100 text-gray-600 hover:bg-gray-200'
      }`}
    >
      {children}
    </button>
  )
}

/** One dashed preview box for a range/fixed chunk on the left stage. */
function RangeCard({ title, thumbs, from, to, t }) {
  const single = from === to
  const pageNo = (p) => (
    <span key={p} className="mt-1 block text-center text-[11px] font-semibold text-slate-500">
      {p}
    </span>
  )
  return (
    <div className="rounded-xl border border-dashed border-gray-400 bg-white/60 p-4">
      <p className="mb-2.5 text-center text-[12.5px] font-bold text-[#1E1E24]">{title}</p>
      <div className="flex items-end justify-center gap-2">
        <div>
          <img src={thumbs[from - 1]} alt="" className="h-[92px] w-auto rounded border border-gray-200 bg-white object-contain shadow-sm" />
          {pageNo(from)}
        </div>
        {!single && (
          <>
            <span className="pb-6 text-[15px] font-bold text-slate-400">…</span>
            <div>
              <img src={thumbs[to - 1]} alt="" className="h-[92px] w-auto rounded border border-gray-200 bg-white object-contain shadow-sm" />
              {pageNo(to)}
            </div>
          </>
        )}
      </div>
      <p className="mt-2 text-center text-[11px] text-slate-500">
        {to - from + 1} {t('split.pagesWord')}
      </p>
    </div>
  )
}

export default function SplitPdf() {
  const { t } = useT()
  const [file, setFile] = useState(null)
  const { pdfDoc, thumbs, loading, error: loadError } = usePdfFile(file)
  const pageCount = pdfDoc ? pdfDoc.getPageCount() : thumbs.length

  const [tab, setTab] = useState('range')
  const [rangeMode, setRangeMode] = useState('custom')
  const [ranges, setRanges] = useState([{ from: 1, to: 2 }])
  const [mergeRanges, setMergeRanges] = useState(false)
  const [fixedSize, setFixedSize] = useState(1)

  const [extractMode, setExtractMode] = useState('all')
  const [selected, setSelected] = useState([])
  const [pageInput, setPageInput] = useState('')
  const [mergeExtract, setMergeExtract] = useState(false)

  const [sizeUnit, setSizeUnit] = useState('MB')
  const [sizeValue, setSizeValue] = useState(2)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(loadError)
  const [result, setResult] = useState(null)

  const thumbUrls = useMemo(() => thumbs.map((x) => x.url), [thumbs])

  /* ---------- derived groups per tab ---------- */
  const customGroups = useMemo(() => (pageCount ? rangesToGroups(ranges, pageCount) : []), [ranges, pageCount])
  const fixedGroups = useMemo(() => (pageCount ? chunkGroups(pageCount, fixedSize) : []), [pageCount, fixedSize])
  const sizeGroups = useMemo(() => (pageCount ? chunkGroups(pageCount, 1) : []), [pageCount])

  /* the Pages tab keeps one selection array that both the grid and the text edit */
  const selectedSet = useMemo(() => new Set(selected), [selected])
  const selectionGroups = useMemo(() => {
    if (!pageCount) return []
    if (extractMode === 'all') return Array.from({ length: pageCount }, (_, i) => [i])
    const list = [...selectedSet].sort((a, b) => a - b)
    const groups = []
    for (const p of list) {
      const last = groups[groups.length - 1]
      if (last && last[last.length - 1] === p - 1) last.push(p)
      else groups.push([p])
    }
    return groups
  }, [pageCount, extractMode, selectedSet])

  const groups = tab === 'range' ? (rangeMode === 'custom' ? customGroups : fixedGroups) : tab === 'pages' ? selectionGroups : sizeGroups
  const merged = tab === 'range' ? mergeRanges : tab === 'pages' ? mergeExtract : false
  const outGroups = useMemo(() => {
    if (!groups.length) return []
    return merged ? [mergeGroups(groups)] : groups
  }, [groups, merged])

  const targetBytes = Math.max(1024, Math.round((Number(sizeValue) || 1) * (sizeUnit === 'MB' ? 1048576 : 1024)))
  const canRun = Boolean(pdfDoc) && (tab === 'size' ? pageCount > 0 : outGroups.length > 0)

  /* ---------- two-way sync: grid <-> "1,5-8" ---------- */
  useEffect(() => {
    if (extractMode === 'all') setPageInput(pageCount ? `1-${pageCount}` : '')
  }, [extractMode, pageCount])

  const togglePage = (index) => {
    if (extractMode === 'all') {
      // first click on a card leaves "extract all" and starts a real selection
      setExtractMode('select')
      const next = pageCount ? Array.from({ length: pageCount }, (_, i) => i).filter((i) => i !== index) : []
      setSelected(next)
      setPageInput(formatRanges(chunkEach(next)))
      return
    }
    const next = selectedSet.has(index) ? selected.filter((p) => p !== index) : [...selected, index].sort((a, b) => a - b)
    setSelected(next)
    setPageInput(formatRanges(next.map((p) => [p])))
  }

  function chunkEach(list) {
    return list.map((p) => [p])
  }

  const onPageInput = (value) => {
    setPageInput(value)
    if (!pageCount) return
    try {
      const parsed = parseRanges(value, pageCount)
      setSelected(parsed.flat())
    } catch {
      /* keep the last valid selection while the user is mid-typing */
    }
  }

  /* ---------- run ---------- */
  const run = async () => {
    if (!pdfDoc) return
    setBusy(true)
    setError(null)
    try {
      let parts
      if (tab === 'size') {
        const { groups: g, sizes } = await splitByMaxSize(pdfDoc, targetBytes)
        const oversize = g.some((one, i) => one.length === 1 && sizes[i] > targetBytes)
        parts = []
        for (const pages of g) {
          const doc = await buildPart(pdfDoc, pages)
          parts.push({ blob: await pdfBlob(doc), pages })
        }
        if (oversize) setError(new Error(tf('split.oversize', { size: formatBytes(sizes[0]) }, t.lang)))
      } else {
        parts = []
        for (const pages of outGroups) {
          const doc = await buildPart(pdfDoc, pages)
          parts.push({ blob: await pdfBlob(doc), pages })
        }
      }
      if (!parts.length) throw new Error(t('split.nothing'))
      const stem = baseName(file.name)
      const nameOf = (pages, i) =>
        tab === 'size'
          ? `${stem}_bag${i + 1}.pdf`
          : `${stem}_p${pages[0] + 1}${pages.length > 1 ? `-${pages[pages.length - 1] + 1}` : ''}.pdf`

      if (parts.length === 1) {
        setResult({
          blob: parts[0].blob,
          filename: nameOf(parts[0].pages, 0),
          inputBytes: file.size,
          outputBytes: parts[0].blob.size,
          note: tf('split.oneFileNote', { pages: parts[0].pages.length }, t.lang),
        })
      } else {
        const zip = new JSZip()
        parts.forEach((p, i) => zip.file(nameOf(p.pages, i), p.blob))
        const blob = await zip.generateAsync({ type: 'blob' })
        setResult({
          blob,
          filename: `${stem}_split.zip`,
          inputBytes: file.size,
          outputBytes: blob.size,
          note: tf('split.zipNote', { count: parts.length }, t.lang),
        })
      }
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  /* ---------- stage ---------- */
  const stage = () => {
    if (!file) return null
    if (loading || !thumbUrls.length) {
      return (
        <div className="flex flex-wrap items-center justify-center gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-[275px] w-[200px] animate-pulse rounded-xl bg-white/70 shadow-md" />
          ))}
        </div>
      )
    }

    if (tab === 'pages') {
      return (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {thumbUrls.map((url, i) => (
            <FileCard
              key={i}
              url={url}
              cardClass="h-[210px] w-full"
              frameClass="flex-1 my-1"
              label={`${t('split.pageN')} ${i + 1}`}
              check={extractMode === 'all' || selectedSet.has(i)}
              onSelect={() => togglePage(i)}
            />
          ))}
        </div>
      )
    }

    if (tab === 'size') {
      return (
        <div className="w-full max-w-[420px] rounded-xl border border-gray-200 bg-white p-5 shadow-[0_2px_8px_rgba(0,0,0,0.08)]">
          <p className="mb-3 text-[13px] font-bold text-[#1E1E24]">{t('split.sizeSummary')}</p>
          <img src={thumbUrls[0]} alt="" className="mx-auto h-[190px] w-auto rounded border border-gray-200 bg-white object-contain shadow-sm" />
          <p className="mt-3 truncate text-center text-xs text-slate-600" title={file.name}>
            {file.name}
          </p>
          <dl className="mt-4 space-y-1.5 text-[13px]">
            <div className="flex justify-between">
              <dt className="text-slate-500">{t('split.fileSize')}</dt>
              <dd className="font-semibold tabular-nums text-[#1E1E24]">{formatBytes(file.size)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">{t('split.pagesWord')}</dt>
              <dd className="font-semibold tabular-nums text-[#1E1E24]">{pageCount}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">{t('split.targetSize')}</dt>
              <dd className="font-semibold tabular-nums text-[#1E1E24]">
                {sizeValue} {sizeUnit}
              </dd>
            </div>
          </dl>
        </div>
      )
    }

    /* Range tab previews: dashed boxes per chunk */
    const list = rangeMode === 'custom' ? customGroups : fixedGroups
    return (
      <div className="flex flex-wrap items-start justify-center gap-4">
        {list.map((g, i) => (
          <RangeCard
            key={i}
            title={`${t('split.rangeN')} ${i + 1}`}
            thumbs={thumbUrls}
            from={g[0] + 1}
            to={g[g.length - 1] + 1}
            t={t}
          />
        ))}
      </div>
    )
  }

  /* ---------- sidebar body ---------- */
  const body = () => {
    if (tab === 'range') {
      return rangeMode === 'custom' ? (
        <div className="space-y-4">
          <div>
            <Label>{t('split.rangeMode')}</Label>
            <div className="mt-2 flex gap-2">
              <ModeButton active onClick={() => setRangeMode('custom')}>
                {t('split.modeCustom')}
              </ModeButton>
              <ModeButton active={false} onClick={() => setRangeMode('fixed')}>
                {t('split.modeFixed')}
              </ModeButton>
            </div>
          </div>

          <div className="space-y-3">
            {ranges.map((r, i) => (
              <div key={i} className="rounded-xl border border-gray-200 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[12.5px] font-bold text-[#1E1E24]">
                    <span className="mr-1.5 select-none text-slate-400">⇅</span>
                    {t('split.rangeN')} {i + 1}
                  </span>
                  {ranges.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setRanges(ranges.filter((_, j) => j !== i))}
                      aria-label="remove range"
                      className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#E5322D]"
                    >
                      ×
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="overflow-hidden rounded-lg border border-gray-300">
                    <span className="block bg-gray-50 px-2 py-1 text-[11px] font-semibold text-slate-500">{t('split.fromPage')}</span>
                    <input
                      type="number"
                      min="1"
                      max={pageCount || 1}
                      value={r.from}
                      onChange={(e) => setRanges(ranges.map((x, j) => (j === i ? { ...x, from: Number(e.target.value) } : x)))}
                      className="w-full px-2 py-1.5 text-[13px] outline-none"
                    />
                  </label>
                  <label className="overflow-hidden rounded-lg border border-gray-300">
                    <span className="block bg-gray-50 px-2 py-1 text-[11px] font-semibold text-slate-500">{t('split.to')}</span>
                    <input
                      type="number"
                      min="1"
                      max={pageCount || 1}
                      value={r.to}
                      onChange={(e) => setRanges(ranges.map((x, j) => (j === i ? { ...x, to: Number(e.target.value) } : x)))}
                      className="w-full px-2 py-1.5 text-[13px] outline-none"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              const last = ranges[ranges.length - 1] || { to: 1 }
              const from = Math.min(pageCount || 1, Number(last.to) + 1)
              setRanges([...ranges, { from, to: Math.min(pageCount || 1, from + 1) }])
            }}
            className="w-full rounded-lg border border-[#2563EB] px-4 py-2 text-sm font-semibold text-[#2563EB] transition-colors hover:bg-blue-50"
          >
            {t('split.addRange')}
          </button>

          <label className="flex items-start gap-2.5 text-[13px] text-[#1E1E24]">
            <input type="checkbox" checked={mergeRanges} onChange={(e) => setMergeRanges(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#2563EB]" />
            <span>{t('split.mergeRanges')}</span>
          </label>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <Label>{t('split.rangeMode')}</Label>
            <div className="mt-2 flex gap-2">
              <ModeButton active={false} onClick={() => setRangeMode('custom')}>
                {t('split.modeCustom')}
              </ModeButton>
              <ModeButton active onClick={() => setRangeMode('fixed')}>
                {t('split.modeFixed')}
              </ModeButton>
            </div>
          </div>
          <label className="block">
            <Label>{t('split.fixedLabel')}</Label>
            <input
              type="number"
              min="1"
              max={pageCount || 1}
              value={fixedSize}
              onChange={(e) => setFixedSize(Math.max(1, Math.min(pageCount || 1, Number(e.target.value) || 1)))}
              className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-[14px] outline-none focus:border-[#2563EB]"
            />
          </label>
          <Info>{tf('split.fixedInfo', { n: fixedSize, count: fixedGroups.length }, t.lang)}</Info>
        </div>
      )
    }

    if (tab === 'pages') {
      const count = extractMode === 'all' ? pageCount : selected.length
      return (
        <div className="space-y-4">
          <div>
            <Label>{t('split.extractMode')}</Label>
            <div className="mt-2 flex gap-2">
              <ModeButton active={extractMode === 'all'} onClick={() => setExtractMode('all')}>
                {t('split.extractAll')}
              </ModeButton>
              <ModeButton active={extractMode === 'select'} onClick={() => setExtractMode('select')}>
                {t('split.selectPages')}
              </ModeButton>
            </div>
          </div>

          {extractMode === 'select' && (
            <label className="block">
              <Label>{t('split.pagesToExtract')}</Label>
              <input
                type="text"
                value={pageInput}
                onChange={(e) => onPageInput(e.target.value)}
                placeholder={t('split.pagesPlaceholder')}
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-[14px] outline-none focus:border-[#2563EB]"
              />
            </label>
          )}

          <label className="flex items-start gap-2.5 text-[13px] text-[#1E1E24]">
            <input type="checkbox" checked={mergeExtract} onChange={(e) => setMergeExtract(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#2563EB]" />
            <span>{t('split.mergeExtract')}</span>
          </label>

          <Info>{mergeExtract ? tf('split.pagesInfoMerged', { count }, t.lang) : tf('split.pagesInfo', { count }, t.lang)}</Info>
        </div>
      )
    }

    return (
      <div className="space-y-4">
        <div>
          <Label>{t('split.maxSizePer')}</Label>
          <div className="mt-2 flex gap-2">
            <input
              type="number"
              min="1"
              value={sizeValue}
              onChange={(e) => setSizeValue(Math.max(1, Number(e.target.value) || 1))}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-[14px] outline-none focus:border-[#2563EB]"
            />
            <div className="flex shrink-0 overflow-hidden rounded-lg border border-gray-300">
              {['MB', 'KB'].map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setSizeUnit(u)}
                  className={`px-3 py-2 text-[12.5px] font-bold transition-colors ${sizeUnit === u ? 'bg-[#2563EB] text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 5, 10].map((kb) => (
            <button
              key={kb}
              type="button"
              onClick={() => {
                setSizeUnit('MB')
                setSizeValue(kb)
              }}
              className={`rounded-full border px-3 py-1.5 text-[12px] font-bold transition-colors ${
                sizeUnit === 'MB' && sizeValue === kb ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]' : 'border-gray-200 text-slate-600 hover:border-[#33333B]'
              }`}
            >
              {kb} MB
            </button>
          ))}
        </div>
        <Info>{tf('split.sizeInfo', { target: `${sizeValue} ${sizeUnit}` }, t.lang)}</Info>
      </div>
    )
  }

  return (
    <ToolShell
      toolId="split-pdf"
      files={file ? [file] : []}
      onFiles={(fs) => {
        setFile(fs[0] || null)
        setSelected([])
        setPageInput('')
      }}
      onClear={() => setFile(null)}
      busy={busy || loading}
      error={error}
      result={result}
      hideDial
      panelTitle={t('split.title')}
      cta={{ label: t('split.cta'), onClick: run, disabled: !canRun }}
      panel={file && pdfDoc ? <TabShell tab={tab} setTab={setTab} t={t}>{body()}</TabShell> : null}
    >
      {stage()}
    </ToolShell>
  )
}

/** Tabs sit flush under the sidebar header, then the tab's own controls follow. */
function TabShell({ tab, setTab, t, children }) {
  return (
    <div>
      <TabBar tab={tab} setTab={setTab} t={t} />
      {children}
    </div>
  )
}
