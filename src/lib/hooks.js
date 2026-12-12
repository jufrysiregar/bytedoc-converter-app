import { useEffect, useRef, useState } from 'react'
import { loadPdfLib, openPdfJs, pageThumbnail } from './pdfjs.js'

/**
 * Load a single File as: pdf-lib doc + pdf.js doc + page thumbnails.
 * Returns { pdfDoc, pdfJs, thumbs: [{url, w, h}], error, loading, bytes }
 * bytes = fresh Uint8Array view of the cached buffer (safe to pass around).
 */
export function usePdfFile(file) {
  const [state, setState] = useState({ loading: false, error: null, pdfDoc: null, pdfJs: null, thumbs: [], bytes: null })
  const seq = useRef(0)

  useEffect(() => {
    const my = ++seq.current
    let cancelled = false
    let pdfJs = null
    if (!file) {
      setState({ loading: false, error: null, pdfDoc: null, pdfJs: null, thumbs: [], bytes: null })
      return
    }
    setState((s) => ({ ...s, loading: true, error: null }))
    ;(async () => {
      try {
        const buffer = await file.arrayBuffer()
        const bytes = new Uint8Array(buffer)
        const pdfDoc = await loadPdfLib(bytes)
        pdfJs = await openPdfJs(new Uint8Array(buffer))
        const thumbs = []
        for (let i = 1; i <= pdfJs.numPages; i++) {
          const url = await pageThumbnail(pdfJs, i, 220)
          if (cancelled || my !== seq.current) return
          thumbs.push({ url })
        }
        if (!cancelled && my === seq.current) {
          setState({ loading: false, error: null, pdfDoc, pdfJs, thumbs, bytes })
        } else {
          await pdfJs.destroy()
        }
      } catch (e) {
        if (!cancelled && my === seq.current) setState((s) => ({ ...s, loading: false, error: e }))
        if (pdfJs) await pdfJs.destroy().catch(() => {})
      }
    })()
    return () => {
      cancelled = true
      setState((s) => {
        if (s.pdfJs) s.pdfJs.destroy().catch(() => {})
        return { loading: false, error: null, pdfDoc: null, pdfJs: null, thumbs: [], bytes: null }
      })
    }
  }, [file])

  return state
}

/**
 * Async metadata for a list of PDF files, for file cards: page count (pdf-lib,
 * cheap) plus a crisp page-1 thumbnail (pdf.js, first page only).
 * Entries are { pages, error, thumb }.
 */
export function usePdfMetaList(files, password = '') {
  const [meta, setMeta] = useState([])
  useEffect(() => {
    let cancelled = false
    if (!files.length) {
      setMeta([])
      return
    }
    const load = async () => {
      const rows = []
      for (const f of files) {
        let entry = { pages: null, error: null, thumb: null }
        try {
          const buffer = await f.arrayBuffer()
          if (password) {
            const pdfJs = await openPdfJs(new Uint8Array(buffer), { password })
            try {
              entry.pages = pdfJs.numPages
              entry.thumb = await pageThumbnail(pdfJs, 1, 220)
            } finally {
              await pdfJs.destroy().catch(() => {})
            }
          } else {
            const doc = await loadPdfLib(buffer)
            entry.pages = doc.getPageCount()
            try {
              // page 1 only: a 220px-wide render is what the card frame shows
              const pdfJs = await openPdfJs(new Uint8Array(buffer))
              try {
                entry.thumb = await pageThumbnail(pdfJs, 1, 220)
              } finally {
                await pdfJs.destroy().catch(() => {})
              }
            } catch {
              entry.thumb = null // a missing preview must never mark the file unreadable
            }
          }
        } catch (e) {
          entry.error = e.message
        }
        rows.push(entry)
        if (cancelled) return
      }
      if (!cancelled) setMeta(rows)
    }
    const timer = window.setTimeout(load, password ? 450 : 0)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [files, password])
  return meta
}
