/**
 * Studio-grade person cut-out for the unified Photo Studio.
 *
 * Engine: briaai/RMBG-1.4 through @huggingface/transformers (ONNX/WASM, runs
 * entirely in the browser tab). Nothing is stored in public/ and no backend is
 * called: the quantised weights are fetched once from the Hugging Face Hub and
 * then served from the browser's own Cache API.
 *
 * Why not pipeline('image-segmentation', ...): verified against the installed
 * library, transformers.js has no model class for RMBG's config and throws
 * `Unsupported model type "SegformerForSemanticSegmentation" for task
 * "image-segmentation"`. The model+processor route below works and, unlike the
 * segmentation pipeline (which argmaxes into hard 0/255 masks), hands back the
 * raw 1024x1024 SOFT alpha matte:
 *
 *   AutoProcessor -> pixel_values [1,3,1024,1024]
 *   model({ input }) -> output [1,1,1024,1024] float32, person = 1.0, backdrop = 0.0
 *
 * Because that matte is already fine at hair level, the old MediaPipe-era hacks
 * (resolution-scaled erosion, border colour keying, polarity guessing) are gone.
 */

const MODEL_ID = 'briaai/RMBG-1.4'

let instance = null // { model, processor, RawImage }
let loading = null

/** Thrown when the weights cannot be fetched (offline on a first visit). */
export class SegmentationUnavailable extends Error {
  constructor(message) {
    super(message || 'Background AI could not be loaded.')
    this.name = 'SegmentationUnavailable'
    this.offline = true
  }
}

/** True once the model is resident in memory (colour swaps are then instant). */
export function isSegmenterReady() {
  return Boolean(instance)
}

/**
 * Was the failure actually a network problem, or something else that must NOT be
 * reported as "no internet"? A stale bundler cache (Vite answers 504 for a
 * dependency it has not re-optimised yet) looks exactly like an offline failure
 * to the user if every error is funneled into the same notice.
 */
export function describeFailure(e) {
  const message = String(e?.message || e || 'unknown error')
  const networkish =
    e instanceof SegmentationUnavailable &&
    /failed to fetch|networkerror|load failed|err_(?:internet|network|connection|name_not_resolved|timed_out)|offline|\b40[13]\b|\b50[234]\b/i.test(message)
  return { networkish, message }
}

/**
 * Progress is reported on a STAGE scale that the whole pipeline shares, so the
 * UI can never stall at one number:
 *   0..25   loading the model (weights download dominates)
 *   25..75  running the segmentation itself
 *   75..95  alpha edge work (curve, backdrop pockets, feather, decontamination)
 *   95..100 compositing the new colour
 */
export const STAGES = { load: 0.25, segment: 0.75, refine: 0.95, done: 1 }

/** Hub download events cover only the first quarter of the bar. */
function progressFraction(event) {
  if (!event) return 0
  if (event.status === 'progress' && event.total > 0) {
    const frac = Math.min(1, event.loaded / event.total)
    return Math.min(STAGES.load, 0.02 + frac * (STAGES.load - 0.02))
  }
  if (event.status === 'ready' || event.status === 'done') return STAGES.load
  return 0.02
}

/**
 * Load once, re-use forever. fp16 first (best edge quality), then the quantised
 * build for devices/networks where it is unavailable.
 * @param {(fraction:number)=>void} [onProgress]
 */
export function getSegmenter(onProgress) {
  if (instance) return Promise.resolve(instance)
  if (loading) return loading

  loading = (async () => {
    // fully dynamic so the ~1 MB engine (and its WASM runtime) stays out of the
    // main bundle, "Asli", crop and compression never load it
    const { AutoModel, AutoProcessor, RawImage, env } = await import('@huggingface/transformers')
    env.allowLocalModels = false
    env.useBrowserCache = true
    // NOTE: the onnxruntime-web WASM glue is fetched from jsDelivr by default
    // (library behaviour when wasmPaths is unset). The model weights always come
    // from the Hugging Face Hub and are then browser-cached; nothing is stored in
    // public/. Pinning the runtime to our own origin needs an ORT subpath import,
    // which its "exports" map blocks, see README if that ever matters.
    let model = null
    let lastError = null
    for (const dtype of ['fp16', 'q8']) {
      try {
        model = await AutoModel.from_pretrained(MODEL_ID, {
          dtype,
          progress_callback: (e) => onProgress?.(progressFraction(e)),
        })
        break
      } catch (e) {
        lastError = e
      }
    }
    if (!model) throw new SegmentationUnavailable(String(lastError?.message || lastError))
    onProgress?.(STAGES.load * 0.8)
    const processor = await AutoProcessor.from_pretrained(MODEL_ID)
    onProgress?.(STAGES.load)
    instance = { model, processor, RawImage }
    return instance
  })().catch((e) => {
    if (e instanceof SegmentationUnavailable) throw e
    throw new SegmentationUnavailable(String(e?.message || e))
  })

  loading = loading.catch((e) => {
    loading = null // a failed load must not poison later attempts
    throw e
  })

  return loading
}

/** Free the ONNX session. */
export function disposeSegmenter() {
  try {
    instance?.model?.dispose?.()
  } catch {
    /* already gone */
  }
  instance = null
  loading = null
}

/** Bilinear sample of the 1024x1024 matte at target pixel x/y. */
export function sampleMask(mask, mw, mh, tw, th, x, y) {
  const fx = (x * mw) / tw
  const fy = (y * mh) / th
  const x0 = Math.min(mw - 1, Math.max(0, Math.floor(fx)))
  const y0 = Math.min(mh - 1, Math.max(0, Math.floor(fy)))
  const x1 = Math.min(mw - 1, x0 + 1)
  const y1 = Math.min(mh - 1, y0 + 1)
  const dx = Math.min(1, Math.max(0, fx - x0))
  const dy = Math.min(1, Math.max(0, fy - y0))
  const a = mask[y0 * mw + x0]
  const b = mask[y0 * mw + x1]
  const c = mask[y1 * mw + x0]
  const d = mask[y1 * mw + x1]
  return a * (1 - dx) * (1 - dy) + b * dx * (1 - dy) + c * (1 - dx) * dy + d * dx * dy
}

/** Separable 1px box blur, the only feather the fine matte needs. */
export function blurAlpha(src, w, h, radius = 1) {
  if (radius < 1) return src
  const tmp = new Float32Array(src.length)
  for (let y = 0; y < h; y++) {
    const row = y * w
    for (let x = 0; x < w; x++) {
      let s = 0
      let c = 0
      for (let k = -radius; k <= radius; k++) {
        const xx = x + k
        if (xx < 0 || xx >= w) continue
        s += src[row + xx]
        c++
      }
      tmp[row + x] = s / c
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0
      let c = 0
      for (let k = -radius; k <= radius; k++) {
        const yy = y + k
        if (yy < 0 || yy >= h) continue
        s += tmp[yy * w + x]
        c++
      }
      src[y * w + x] = s / c
    }
  }
  return src
}

/**
 * Dominant colour of the ORIGINAL backdrop, sampled from the top, left and right
 * borders (never the bottom, where shoulders usually sit).
 *
 * `chromatic` is the safety guard: keying a saturated studio red/blue is safe,
 * keying a near-white or grey backdrop would eat a white shirt, so we only do it
 * for strongly coloured backdrops.
 */
export function borderBackground(px, w, h) {
  const band = Math.max(2, Math.round(Math.min(w, h) * 0.02))
  let rs = 0
  let gs = 0
  let bs = 0
  let n = 0
  const samples = []
  const sample = (x, y) => {
    const i = (y * w + x) * 4
    rs += px[i]
    gs += px[i + 1]
    bs += px[i + 2]
    samples.push(px[i], px[i + 1], px[i + 2])
    n++
  }
  for (let x = 0; x < w; x += 2) for (let t = 0; t < band; t++) sample(x, t)
  for (let y = 0; y < h; y += 2) {
    for (let t = 0; t < band; t++) {
      sample(t, y)
      sample(w - 1 - t, y)
    }
  }
  if (!n) return { r: 0, g: 0, b: 0, spread: 0, uniform: false, chromatic: false }
  const r = rs / n
  const g = gs / n
  const b = bs / n
  let v = 0
  for (let i = 0; i < samples.length; i += 3) {
    const dr = samples[i] - r
    const dg = samples[i + 1] - g
    const db = samples[i + 2] - b
    v += dr * dr + dg * dg + db * db
  }
  const spread = Math.sqrt(v / (samples.length / 3))
  const chroma = Math.max(r, g, b) - Math.min(r, g, b)
  return { r, g, b, spread, uniform: spread < 42, chromatic: chroma > 40 }
}

/**
 * Which pixels are the ORIGINAL backdrop that the model wrongly kept?
 *
 * A pixel counts only when it is (a) close to the backdrop colour AND (b)
 * reachable from the image border by walking through such pixels. That second
 * condition is what makes this safe: the red pocket between arm and torso opens
 * toward the edge, so it IS reachable and gets removed; a red tie sealed in by a
 * white shirt is NOT reachable and survives.
 *
 * Returns a Uint8Array (1 = backdrop pocket), or null when keying is unsafe.
 */
export function backgroundPockets(px, w, h, bg, tol = 60) {
  if (!bg || !bg.uniform || !bg.chromatic) return null
  const total = w * h
  const like = new Uint8Array(total)
  for (let i = 0; i < total; i++) {
    const p = i * 4
    const dr = px[p] - bg.r
    const dg = px[p + 1] - bg.g
    const db = px[p + 2] - bg.b
    if (Math.sqrt(dr * dr + dg * dg + db * db) < tol) like[i] = 1
  }

  const seen = new Uint8Array(total)
  const queue = new Int32Array(total)
  let head = 0
  let tail = 0
  const seed = (i) => {
    if (like[i] && !seen[i]) {
      seen[i] = 1
      queue[tail++] = i
    }
  }
  for (let x = 0; x < w; x++) {
    seed(x)
    seed((h - 1) * w + x)
  }
  for (let y = 0; y < h; y++) {
    seed(y * w)
    seed(y * w + w - 1)
  }

  while (head < tail) {
    const i = queue[head++]
    const x = i % w
    if (x > 0 && like[i - 1] && !seen[i - 1]) {
      seen[i - 1] = 1
      queue[tail++] = i - 1
    }
    if (x < w - 1 && like[i + 1] && !seen[i + 1]) {
      seen[i + 1] = 1
      queue[tail++] = i + 1
    }
    if (i - w >= 0 && like[i - w] && !seen[i - w]) {
      seen[i - w] = 1
      queue[tail++] = i - w
    }
    if (i + w < total && like[i + w] && !seen[i + w]) {
      seen[i + w] = 1
      queue[tail++] = i + w
    }
  }
  return seen
}

/**
 * Edge colour decontamination: semi-transparent pixels (0 < alpha < 0.98) still
 * carry the OLD backdrop RGB, which shows up as a coloured halo once a new
 * backdrop is composited. They inherit the colour of the nearest solid
 * foreground pixel instead. The matte itself is never modified.
 */export function decontaminate(rgba, alpha, w, h) {
  const SOLID = 0.98
  const n = w * h
  const known = new Uint8Array(n)
  for (let i = 0; i < n; i++) known[i] = alpha[i] >= SOLID ? 1 : 0

  let edges = 0
  for (let i = 0; i < n; i++) if (!known[i] && alpha[i] > 0) edges++
  if (!edges) return rgba

  let frontier = known.slice()
  for (let pass = 0; pass < 6 && edges > 0; pass++) {
    const next = frontier.slice()
    let progressed = 0
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        if (frontier[i]) continue
        let r = 0
        let g = 0
        let b = 0
        let c = 0
        if (x > 0 && frontier[i - 1]) {
          const j = (i - 1) * 4
          r += rgba[j]
          g += rgba[j + 1]
          b += rgba[j + 2]
          c++
        }
        if (x < w - 1 && frontier[i + 1]) {
          const j = (i + 1) * 4
          r += rgba[j]
          g += rgba[j + 1]
          b += rgba[j + 2]
          c++
        }
        if (y > 0 && frontier[i - w]) {
          const j = (i - w) * 4
          r += rgba[j]
          g += rgba[j + 1]
          b += rgba[j + 2]
          c++
        }
        if (y < h - 1 && frontier[i + w]) {
          const j = (i + w) * 4
          r += rgba[j]
          g += rgba[j + 1]
          b += rgba[j + 2]
          c++
        }
        if (!c) continue
        const p = i * 4
        rgba[p] = r / c
        rgba[p + 1] = g / c
        rgba[p + 2] = b / c
        next[i] = 1
        progressed++
        if (alpha[i] > 0) edges--
      }
    }
    frontier = next
    if (!progressed) break
  }
  return rgba
}

/**
 * Run RMBG-1.4 on `source` and return everything needed to composite it later.
 *
 * @returns {Promise<{orig, baseAlpha, width, height, scale}>} `orig` is the
 *          photo at cut-out resolution and `baseAlpha` the matte (0..255).
 *          The page owns a working copy of that array, edits it with the manual
 *          brush, and builds any backdrop with compositeCanvas(), no second
 *          model run for Merah/Biru/Putih/Kustom or for Undo/Reset.
 */
export async function cutout(source, sourceW, sourceH, color, opts = {}) {
  const { maxWidth = 1800, onProgress } = opts
  const { model, processor, RawImage } = await getSegmenter(onProgress)

  const scale = Math.min(1, maxWidth / Math.max(1, sourceW))
  const w = Math.max(1, Math.round(sourceW * scale))
  const h = Math.max(1, Math.round(sourceH * scale))

  const src = document.createElement('canvas')
  src.width = w
  src.height = h
  const sctx = src.getContext('2d')
  sctx.drawImage(source, 0, 0, w, h)

  onProgress?.(STAGES.load + 0.02) // just inside the segmentation band
  const prepared = await processor(await RawImage.read(src))
  const { output } = await model({ input: prepared.pixel_values })
  onProgress?.(STAGES.segment)

  const dims = output.dims // [1,1,H,W]
  const mh = dims[2]
  const mw = dims[3]
  const matte = output.data

  const alpha = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) alpha[y * w + x] = Math.min(1, Math.max(0, sampleMask(matte, mw, mh, w, h, x, y)))

  const img = sctx.getImageData(0, 0, w, h)
  const ip = img.data

  onProgress?.(STAGES.segment + 0.05)
  // RMBG keeps the arm-to-torso / neck gap INSIDE the subject silhouette, so the
  // original studio colour survives there as a solid patch. Drop exactly the
  // backdrop-coloured area that is reachable from the image border.
  const pockets = backgroundPockets(ip, w, h, borderBackground(ip, w, h))
  if (pockets) {
    for (let i = 0; i < pockets.length; i++) if (pockets[i]) alpha[i] = 0
  }

  blurAlpha(alpha, w, h, 1)
  onProgress?.(STAGES.refine - 0.05)
  decontaminate(ip, alpha, w, h)
  onProgress?.(STAGES.refine)

  // The matte is handed back as a MUTABLE single-channel array plus the original
  // pixels: the manual brush edits that array, and any backdrop colour is just a
  // re-composite. A baked transparent foreground canvas could not do that (it has
  // no original pixels to restore).
  const baseAlpha = new Uint8ClampedArray(w * h)
  for (let i = 0; i < baseAlpha.length; i++) baseAlpha[i] = Math.round(Math.min(1, Math.max(0, alpha[i])) * 255)

  // the last sliver of the bar is the colour being applied on top
  onProgress?.(STAGES.done)

  return { orig: src, baseAlpha, width: w, height: h, scale }
}

/**
 * Live mask layer for the manual refinement brush.
 *
 * The matte lives in ONE place (a Uint8ClampedArray owned by the page) and this
 * canvas mirrors it. Only the dirty rect of a stroke is pushed back with
 * putImageData(..., dirtyRect), so a stroke costs a few hundred pixels instead
 * of a full 2400x1600 upload.
 */
export function createMaskLayer(mask, w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(w, h)
  const d = img.data
  for (let i = 0; i < mask.length; i++) {
    d[i * 4] = 255 // white, so the layer only carries ALPHA
    d[i * 4 + 1] = 255
    d[i * 4 + 2] = 255
    d[i * 4 + 3] = mask[i]
  }
  ctx.putImageData(img, 0, 0)
  return { canvas, ctx, img }
}

export function updateMaskLayer(layer, mask, w, rect) {
  if (!rect || !(rect.w > 0) || !(rect.h > 0)) return layer.canvas
  const h = mask.length / w
  const x0 = Math.max(0, Math.min(w, rect.x))
  const y0 = Math.max(0, Math.min(h, rect.y))
  const x1 = Math.max(0, Math.min(w, rect.x + rect.w))
  const y1 = Math.max(0, Math.min(h, rect.y + rect.h))
  if (x1 <= x0 || y1 <= y0) return layer.canvas
  const d = layer.img.data
  for (let y = y0; y < y1; y++) {
    const row = y * w + x0
    for (let x = 0; x < x1 - x0; x++) d[(row + x) * 4 + 3] = mask[row + x]
  }
  layer.ctx.putImageData(layer.img, 0, 0, x0, y0, x1 - x0, y1 - y0)
  return layer.canvas
}

/**
 * Compose original pixels + mask over a solid backdrop.
 *
 * Order matters: draw the photo, cut it with the mask (destination-in), then
 * lay the new colour BEHIND it (destination-over). Doing the colour first would
 * get erased by destination-in.
 */
export function compositeCanvas(orig, maskCanvas, color, maxW = 0) {
  const scale = maxW > 0 ? Math.min(1, maxW / Math.max(1, orig.width)) : 1
  const w = Math.max(1, Math.round(orig.width * scale))
  const h = Math.max(1, Math.round(orig.height * scale))
  const out = document.createElement('canvas')
  out.width = w
  out.height = h
  const ctx = out.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(orig, 0, 0, w, h)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.drawImage(maskCanvas, 0, 0, w, h)
  ctx.globalCompositeOperation = 'destination-over'
  ctx.fillStyle = color
  ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'source-over'
  return out
}

/** Preview-only composite: deliberately small (see below). */
export function previewUrl(orig, maskCanvas, color, maxW = 960) {
  return compositeCanvas(orig, maskCanvas, color, maxW).toDataURL('image/jpeg', 0.85)
}
