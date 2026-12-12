import { saveAs } from 'file-saver'

export function formatBytes(bytes) {
  if (bytes == null || Number.isNaN(bytes)) return '-'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function baseName(name) {
  return (name || 'file').replace(/\.[^.]+$/, '')
}

export function extOf(name) {
  const m = /\.([^.]+)$/.exec(name || '')
  return m ? m[1].toLowerCase() : ''
}

/**
 * Download a Blob and release its object URL afterwards.
 * (The Blob itself is GC'd once no references remain.)
 */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export function downloadDataUrl(dataUrl, filename) {
  saveAs(dataUrl, filename)
}

export function readImageFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error(`Could not read image: ${file.name}`))
    }
    img.src = url
  })
}

/** Canvas -> Blob (mime + quality). */
export function canvasToBlob(canvas, mime = 'image/jpeg', quality = 0.9) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))),
      mime,
      quality
    )
  })
}

/**
 * Encode a canvas as JPEG iteratively until it fits targetBytes.
 * Shrinks dimensions step by step, then quality. Returns { blob, bytes }.
 */
export async function canvasToJpegUnder(canvas, targetBytes) {
  let w = canvas.width
  let h = canvas.height
  for (let step = 0; step < 14; step++) {
    const c = document.createElement('canvas')
    c.width = Math.round(w)
    c.height = Math.round(h)
    c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height)
    for (const q of [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3]) {
      const blob = await canvasToBlob(c, 'image/jpeg', q)
      if (blob.size <= targetBytes) return { blob, bytes: blob.size }
    }
    w *= 0.85
    h *= 0.85
    if (w < 120) break
  }
  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.25)
  return { blob, bytes: blob.size }
}

/**
 * Binary-search a JPEG quality for a canvas near a target size.
 * Returns the largest quality blob still <= targetBytes (or the smallest found).
 */
export async function jpegAtTargetQuality(canvas, targetBytes) {
  let lo = 0.05
  let hi = 0.95
  let best = null
  for (let i = 0; i < 8; i++) {
    const mid = (lo + hi) / 2
    const blob = await canvasToBlob(canvas, 'image/jpeg', mid)
    if (blob.size <= targetBytes) {
      best = { blob, quality: mid }
      lo = mid
    } else {
      hi = mid
    }
  }
  if (!best) best = { blob: await canvasToBlob(canvas, 'image/jpeg', 0.05), quality: 0.05 }
  return best
}

/** Keep only files matching an accept spec, e.g. ".pdf" or "image/jpeg,image/*". */
export function filterByAccept(list, accept) {
  const files = Array.from(list || [])
  if (!accept) return files
  const specs = accept
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
  return files.filter((f) =>
    specs.some((spec) => {
      if (spec.startsWith('.')) return f.name.toLowerCase().endsWith(spec) || f.type.endsWith(spec.slice(1))
      if (spec.endsWith('/*')) return f.type.startsWith(spec.slice(0, -1))
      return f.type === spec
    })
  )
}

export function parseSizeInput(value) {
  // Accepts "200 KB", "1 MB", "500" (KB assumed) -> bytes
  const m = /^\s*([\d.]+)\s*(kb|mb|kib|mib|k|m)?\s*$/i.exec(value || '')
  if (!m) return null
  const n = parseFloat(m[1])
  if (!Number.isFinite(n) || n <= 0) return null
  const unit = (m[2] || 'kb').toLowerCase()
  if (unit === 'mb' || unit === 'mib') return Math.round(n * 1024 * 1024)
  return Math.round(n * 1024)
}
