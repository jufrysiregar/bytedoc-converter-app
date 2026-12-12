/**
 * EXIF orientation helpers.
 *
 * Why this exists: browsers apply a JPEG's EXIF orientation automatically, so the
 * card preview shows the photo upright, but pdf-lib's `embedJpg` writes the raw
 * scan data and never looks at EXIF at all (pdf-lib ships 139 JS files with zero
 * mentions of "exif" or "orientation"). Without this, a phone photo comes out of
 * the PDF rotated sideways even though nothing in our code rotated it.
 *
 * Deliberately dependency-free (no ./files -> file-saver chain) so the parsing and
 * the transform maths are unit-testable in Node.
 */

/**
 * Pure EXIF Orientation reader, returns 1..8. Defaults to 1 for non-JPEG input,
 * a missing Exif APP1, or malformed data (never guesses).
 */
export function readJpegExifOrientation(bytes) {
  try {
    const v = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || [])
    if (v.length < 4 || v[0] !== 0xff || v[1] !== 0xd8) return 1
    let off = 2
    while (off + 4 <= v.length) {
      if (v[off] !== 0xff) return 1
      const marker = v[off + 1]
      if (marker === 0xda || marker === 0xd9) return 1 // scan data reached
      const len = (v[off + 2] << 8) | v[off + 3]
      if (len < 2) return 1
      if (marker === 0xe1) return orientationFromExif(v.subarray(off + 4, off + 2 + len))
      off += 2 + len
    }
    return 1
  } catch {
    return 1
  }
}

function orientationFromExif(seg) {
  if (!seg || seg.length < 14) return 1
  const header = String.fromCharCode(seg[0], seg[1], seg[2], seg[3], seg[4], seg[5])
  if (header !== 'Exif\0\0') return 1
  // TIFF block starts right after the 6-byte "Exif\0\0" header
  const t = 6
  const little = seg[t] === 0x49 && seg[t + 1] === 0x49
  const u16 = (i) => (little ? (seg[i + 1] << 8) | seg[i] : (seg[i] << 8) | seg[i + 1])
  const u32 = (i) =>
    little
      ? ((seg[i + 3] << 24) | (seg[i + 2] << 16) | (seg[i + 1] << 8) | seg[i]) >>> 0
      : ((seg[i] << 24) | (seg[i + 1] << 16) | (seg[i + 2] << 8) | seg[i + 3]) >>> 0
  if (u16(t + 2) !== 42) return 1
  const ifd = t + u32(t + 4)
  if (ifd + 2 > seg.length) return 1
  const entries = u16(ifd)
  for (let i = 0; i < entries; i++) {
    const e = ifd + 2 + i * 12
    if (e + 12 > seg.length) break
    if (u16(e) === 0x0112) {
      const value = u16(e + 8)
      return value >= 1 && value <= 8 ? value : 1
    }
  }
  return 1
}

/**
 * The canvas transform that reproduces what the browser showed for a given EXIF
 * orientation. Pure, so the corner mapping can be tested without a canvas.
 */
export function exifTransform(orientation, w, h) {
  const table = {
    1: [1, 0, 0, 1, 0, 0],
    2: [-1, 0, 0, 1, w, 0],
    3: [-1, 0, 0, -1, w, h],
    4: [1, 0, 0, -1, 0, h],
    5: [0, 1, 1, 0, 0, 0],
    6: [0, 1, -1, 0, h, 0],
    7: [0, -1, -1, 0, h, w],
    8: [0, -1, 1, 0, 0, w],
  }
  // An unknown/invalid tag must fall back to "do nothing", not to a swapped canvas.
  const valid = orientation >= 2 && orientation <= 8
  const m = table[orientation] || table[1]
  const swap = valid && orientation >= 5
  return { a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5], cw: swap ? h : w, ch: swap ? w : h }
}

/**
 * The STORED pixel size from the JPEG SOF marker (this is what pdf-lib reads and
 * what it will draw if we hand it the raw bytes, it ignores EXIF entirely).
 * Pure, so it can be unit-tested in Node. Returns null for non-JPEG/unparsable.
 */
export function readJpegSize(bytes) {
  try {
    const v = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || [])
    if (v.length < 4 || v[0] !== 0xff || v[1] !== 0xd8) return null
    let off = 2
    while (off + 9 <= v.length) {
      if (v[off] !== 0xff) return null
      const marker = v[off + 1]
      // SOF0..SOF15 except DHT(C4), JPG reserve(C8), DAC(CC)
      const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
      const len = (v[off + 2] << 8) | v[off + 3]
      if (len < 2) return null
      if (isSof) {
        return {
          h: (v[off + 5] << 8) | v[off + 6],
          w: (v[off + 7] << 8) | v[off + 8],
        }
      }
      off += 2 + len
    }
    return null
  } catch {
    return null
  }
}

/**
 * Which bake is needed, decided from what the browser actually reported, never
 * from a guess about browser behaviour:
 *  - 'none'    : nothing to do (EXIF 1 / PNG / already upright)
 *  - 'redraw'  : the browser ALREADY applied EXIF (shown != stored), so just
 *                re-encode what it shows. Applying exifTransform here would
 *                rotate the picture a SECOND time, that was the sideways bug.
 *  - 'matrix'  : the browser ignored EXIF (shown == stored but tag > 1), so the
 *                stored pixels really are sideways and we must rotate them.
 */
export function orientationBakeMode({ exif, stored, shown }) {
  if (!(exif >= 2 && exif <= 8)) return 'none'
  if (!stored || !shown) return 'redraw'
  const swapped = stored.w !== shown.w || stored.h !== shown.h
  return swapped ? 'redraw' : 'matrix'
}

/** Re-encode exactly what the browser paints (identity draw at the shown size). */
export function redrawCanvas(img, w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w))
  canvas.height = Math.max(1, Math.round(h))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** Bake an EXIF-oriented image into an upright canvas (browser only). */
export function uprightCanvas(img, orientation) {
  const w = img.naturalWidth || img.width
  const h = img.naturalHeight || img.height
  if (!(orientation >= 2 && orientation <= 8)) return { canvas: null, w, h }
  const t = exifTransform(orientation, w, h)
  const canvas = document.createElement('canvas')
  canvas.width = t.cw
  canvas.height = t.ch
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.setTransform(t.a, t.b, t.c, t.d, t.e, t.f)
  ctx.drawImage(img, 0, 0)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  return { canvas, w: t.cw, h: t.ch }
}

/** Rotate a drawable by an exact multiple of 90 degrees (browser only). */
export function rotateCanvas(source, w, h, degrees) {
  const canvas = document.createElement('canvas')
  const swap = Math.abs(degrees % 180) === 90
  canvas.width = swap ? h : w
  canvas.height = swap ? w : h
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate((degrees * Math.PI) / 180)
  ctx.drawImage(source, -w / 2, -h / 2, w, h)
  return canvas
}
