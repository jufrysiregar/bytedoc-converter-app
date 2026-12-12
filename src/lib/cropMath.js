/**
 * Pure crop maths for the Photo Studio crop box (no DOM), so the exact functions
 * the component runs can be unit-tested head-lessly.
 *
 * Model (classic photo-editor crop): the WHOLE photo is shown fitted inside the
 * stage, and a bright aspect-locked box is dragged / resized over it while the
 * rest is dimmed. Rectangles live in SOURCE pixels, so what the user sees is
 * literally what the exporter crops.
 */

/** Fit the entire photo inside the stage (contain), never crops, never letterboxes the frame. */
export function containFit(availW, availH, imgW, imgH) {
  if (!(availW > 0 && availH > 0 && imgW > 0 && imgH > 0)) return null
  const scale = Math.min(availW / imgW, availH / imgH)
  return { w: imgW * scale, h: imgH * scale, scale }
}

/** Largest centred box of `ratio` inside the photo (the starting crop box). */
export function centreCrop(imgW, imgH, ratio) {
  if (!(imgW > 0 && imgH > 0 && ratio > 0)) return null
  if (imgW / imgH > ratio) return { x: (imgW - imgH * ratio) / 2, y: 0, w: imgH * ratio, h: imgH }
  return { x: 0, y: (imgH - imgW / ratio) / 2, w: imgW, h: imgW / ratio }
}

/** Slide the box by (dx, dy) source px, clamped so it stays fully inside the photo. */
export function moveRect(rect, dx, dy, imgW, imgH) {
  const w = Math.min(rect.w, imgW)
  const h = Math.min(rect.h, imgH)
  return {
    x: Math.max(0, Math.min(imgW - w, rect.x + dx)),
    y: Math.max(0, Math.min(imgH - h, rect.y + dy)),
    w,
    h,
  }
}

/**
 * Resize from a corner handle while keeping the locked ratio, anchored on the
 * opposite corner, and never leaving the photo bounds. A drag that would shrink
 * the box below `minPx` is ignored (returns the rect unchanged).
 */
export function resizeRect(rect, corner, dx, dy, imgW, imgH, ratio, minPx = 24) {
  if (!rect || !(ratio > 0) || !(imgW > 0 && imgH > 0)) return rect
  const east = corner === 'ne' || corner === 'se'
  const south = corner === 'se' || corner === 'sw'
  const dirX = east ? 1 : -1
  const dirY = south ? 1 : -1
  const ax = east ? rect.x : rect.x + rect.w // anchor = opposite corner
  const ay = south ? rect.y : rect.y + rect.h
  const maxW = dirX > 0 ? imgW - ax : ax
  const maxH = dirY > 0 ? imgH - ay : ay

  let w = rect.w + dirX * dx
  if (Math.abs(dy) > Math.abs(dx)) w = rect.h * ratio + dirY * dy * ratio
  let h = w / ratio
  if (h > maxH) {
    h = maxH
    w = h * ratio
  }
  if (w > maxW) {
    w = maxW
    h = w / ratio
  }
  if (w < minPx || h < minPx) return rect

  return {
    x: dirX > 0 ? ax : ax - w,
    y: dirY > 0 ? ay : ay - h,
    w,
    h,
  }
}

/** The export rect: inside the photo, ratio preserved, non-degenerate. */
export function normaliseRect(rect, imgW, imgH, ratio) {
  if (!rect || !(imgW > 0 && imgH > 0)) return null
  const w = Math.max(1, Math.min(rect.w, imgW))
  const h = ratio > 0 ? w / ratio : Math.max(1, Math.min(rect.h, imgH))
  const hh = Math.min(h, imgH)
  const ww = ratio > 0 ? hh * ratio : w
  return {
    sx: Math.max(0, Math.min(imgW - ww, rect.x)),
    sy: Math.max(0, Math.min(imgH - hh, rect.y)),
    sw: Math.min(ww, imgW),
    sh: Math.min(hh, imgH),
  }
}
