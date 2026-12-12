/**
 * Pure brush maths for the Photo Studio manual refinement tool.
 *
 * The mask is ONE single-channel Uint8ClampedArray at the cut-out resolution
 * (0 = backdrop, 255 = subject). Everything the pointer does is computed here,
 * in plain numbers, so the coordinate mapping and the stroke shape can be
 * unit-tested exactly like src/lib/cropMath.js, the browser only ever draws
 * the result.
 */

/**
 * Axis-aligned clamp of a brush footprint to the mask.
 * Returns null when the dab misses the mask entirely, an empty rect placed
 * outside the canvas would otherwise poison the stroke's dirty area.
 */
export function strokeBounds(cx, cy, radius, w, h) {
  const x = Math.max(0, Math.floor(cx - radius))
  const y = Math.max(0, Math.floor(cy - radius))
  const x1 = Math.min(w, Math.ceil(cx + radius) + 1)
  const y1 = Math.min(h, Math.ceil(cy + radius) + 1)
  const bw = x1 - x
  const bh = y1 - y
  if (bw <= 0 || bh <= 0) return null
  return { x, y, w: bw, h: bh }
}

/** Union of two rects (used to grow one stroke's dirty area). */
export function unionRect(a, b) {
  const empty = (r) => !r || !(r.w > 0) || !(r.h > 0)
  if (empty(a)) return empty(b) ? null : { ...b }
  if (empty(b)) return { ...a }
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  const x1 = Math.max(a.x + a.w, b.x + b.w)
  const y1 = Math.max(a.y + a.h, b.y + b.h)
  return { x, y, w: x1 - x, h: y1 - y }
}

function blend(mask, i, value, strength) {
  const cur = mask[i]
  // soft edge: pull towards the target value, fully inside the core
  mask[i] = Math.round(cur + (value - cur) * strength)
}

/**
 * Paint one round dab. `strength` falls off from 1 at the centre to 0 at the
 * rim (feather), so strokes look soft without a second blur pass.
 * Mutates `mask` and returns the dirty rect.
 */
export function paintDab(mask, w, h, cx, cy, radius, value, feather = 0.45) {
  const r = Math.max(0.5, radius)
  const box = strokeBounds(cx, cy, r, w, h)
  if (!box) return null
  const core = r * (1 - feather)
  for (let y = box.y; y < box.y + box.h; y++) {
    const dy = y + 0.5 - cy
    for (let x = box.x; x < box.x + box.w; x++) {
      const dx = x + 0.5 - cx
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d > r) continue
      const strength = d <= core ? 1 : 1 - (d - core) / (r - core || 1)
      blend(mask, y * w + x, value, Math.min(1, Math.max(0, strength)))
    }
  }
  return box
}

/**
 * Stamp a whole stroke from (x0,y0) to (x1,y1). Points are interpolated so a
 * fast mouse move can never leave gaps, and the step is half a pixel of radius.
 * Returns the accumulated dirty rect (null when nothing was painted).
 */
export function paintStroke(mask, w, h, from, to, radius, value, feather = 0.45) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const dist = Math.hypot(dx, dy)
  const step = Math.max(0.5, radius / 2)
  const n = Math.max(1, Math.ceil(dist / step))
  let dirty = null
  for (let i = 0; i <= n; i++) {
    const t = i / n
    dirty = unionRect(dirty, paintDab(mask, w, h, from.x + dx * t, from.y + dy * t, radius, value, feather))
  }
  if (!dirty) return null
  // final clamp: a stroke that leaves the canvas must never widen the dirty area
  // past the mask, or the layer redraw would touch rows that do not exist
  const x0 = Math.max(0, Math.min(w, dirty.x))
  const y0 = Math.max(0, Math.min(h, dirty.y))
  const x1 = Math.max(0, Math.min(w, dirty.x + dirty.w))
  const y1 = Math.max(0, Math.min(h, dirty.y + dirty.h))
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null
}

/** Copy a rect out of the mask so it can be pushed onto the undo stack. */
export function snapshotRegion(mask, w, rect) {
  const data = new Uint8ClampedArray(rect.w * rect.h)
  for (let y = 0; y < rect.h; y++) {
    data.set(mask.subarray((rect.y + y) * w + rect.x, (rect.y + y) * w + rect.x + rect.w), y * rect.w)
  }
  return { ...rect, data }
}

export function restoreRegion(mask, w, snap) {
  for (let y = 0; y < snap.h; y++) {
    mask.set(snap.data.subarray(y * snap.w, (y + 1) * snap.w), (snap.y + y) * w + snap.x)
  }
  return { x: snap.x, y: snap.y, w: snap.w, h: snap.h }
}

/**
 * Map a pointer position to mask pixels.
 *
 * @param box    the rendered photo rect (client coordinates)
 * @param maskW/maskH the mask resolution
 * A pointer outside the photo is clamped to its edge, so a stroke that starts
 * inside and drags out never jumps.
 */
export function mapPoint(box, maskW, maskH, clientX, clientY) {
  if (!box || !(box.width > 0) || !(box.height > 0)) return null
  const nx = Math.min(1, Math.max(0, (clientX - box.left) / box.width))
  const ny = Math.min(1, Math.max(0, (clientY - box.top) / box.height))
  return { x: nx * maskW, y: ny * maskH }
}

/**
 * A brush size picked in SCREEN pixels must cover the same visual area no
 * matter how big the mask is, so convert with the same ratio the preview uses.
 */
export function mapRadius(displayWidth, maskW, displayRadius) {
  if (!(displayWidth > 0) || !(maskW > 0)) return 0
  return Math.max(0.5, (maskW / displayWidth) * displayRadius)
}

/** Cap the undo history so a long session cannot grow memory without bounds. */
export function pushUndo(stack, snap, limit = 15) {
  const next = stack.concat([snap])
  return next.length > limit ? next.slice(next.length - limit) : next
}
