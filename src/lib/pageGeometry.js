/**
 * Single source of truth for the JPG -> PDF page geometry.
 *
 * Both the live card preview (PaperSheet) and the real pdf-lib export call these
 * functions, so the preview can no longer disagree with the exported page.
 * Kept in plain .js (no JSX) so it is unit-testable in Node.
 */

// Exactly three page sizes; A4 is the default. `portrait` = PDF page in POINTS.
export const PAGE_SIZES = {
  fit: { label: 'Fit (Same page size as image)', portrait: null },
  a4: { label: 'A4 (297×210 mm)', portrait: [595.28, 841.89] },
  letter: { label: 'US Letter (215×279.4 mm)', portrait: [612, 792] },
}

/** PDF margins in points (20px / 50px at 96dpi -> pt). */
export const MARGINS = { none: 0, small: 20 * 0.75, big: 50 * 0.75 }
/** Preview margins in CSS px, so the white border visibly changes. */
export const MARGIN_PX = { none: 0, small: 10, big: 20 }

/** Usable area inside the card frame (card 240x275 - p-4*2, minus filename line + my-1). */
export const FRAME = { w: 208, h: 207 }

/** Size a picture occupies AFTER the user's explicit rotation (0/90/180/270). */
export function rotatedSize(dims, rotation) {
  const n = dims && dims.w > 0 && dims.h > 0 ? dims : { w: 4, h: 3 }
  const swap = Math.abs(rotation % 180) === 90
  return swap ? { w: n.h, h: n.w } : { w: n.w, h: n.h }
}

/**
 * Page size in PDF points.
 * `imgW/imgH` must be the image size AFTER rotation (the embedded image for the
 * export, rotatedSize() for the preview), that keeps both paths identical.
 * Page orientation NEVER rotates the picture; it only picks the page box.
 */
export function pagePoints({ pageSize, orientation, imgW, imgH }) {
  if (pageSize === 'fit') {
    const shortSide = Math.min(imgW, imgH)
    const longSide = Math.max(imgW, imgH)
    return orientation === 'landscape' ? [longSide, shortSide] : [shortSide, longSide]
  }
  const [w, h] = PAGE_SIZES[pageSize].portrait
  return orientation === 'landscape' ? [h, w] : [w, h]
}

export function pageRatio(opts) {
  const [w, h] = pagePoints(opts)
  return w / h
}

/** contain-fit a page of `ratio` inside the card frame -> sheet box in CSS px. */
export function sheetBox(ratio, frame = FRAME) {
  if (!(ratio > 0)) return { w: frame.w, h: frame.h }
  let w = frame.w
  let h = w / ratio
  if (h > frame.h) {
    h = frame.h
    w = h * ratio
  }
  return { w, h }
}

/**
 * Where the upright picture lands on the page. Only `marginPt` shrinks the box,
 * never the orientation.
 *
 *  mode 'contain' (default): whole picture visible, white fills the leftover.
 *  mode 'cover'            : leftover white is removed by scaling up until the box
 *                            is covered, the overflow is clipped by the page box,
 *                            so part of the picture is cropped. Opt-in only.
 */
export function placeImage({ pageW, pageH, marginPt, imgW, imgH, mode = 'contain' }) {
  const availW = Math.max(1, pageW - marginPt * 2)
  const availH = Math.max(1, pageH - marginPt * 2)
  const scale = (mode === 'cover' ? Math.max : Math.min)(availW / imgW, availH / imgH)
  const drawW = imgW * scale
  const drawH = imgH * scale
  return { drawW, drawH, x: (pageW - drawW) / 2, y: (pageH - drawH) / 2, mode }
}

/** True when contain-fit still leaves a visible white strip (i.e. ratios differ). */
export function hasLetterbox({ pageW, pageH, marginPt, imgW, imgH }) {
  const p = placeImage({ pageW, pageH, marginPt, imgW, imgH, mode: 'contain' })
  return p.drawW < pageW - 0.5 || p.drawH < pageH - 0.5
}

/** Natural orientation of the first uploaded picture, used only to seed the toggle. */
export function initialOrientation(dims) {
  const n = dims && dims.w > 0 && dims.h > 0 ? dims : null
  if (!n) return null
  return n.w >= n.h ? 'landscape' : 'portrait'
}
