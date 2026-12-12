import { canvasToBlob } from './files.js'

/**
 * Image helpers shared by the PDF tools.
 *
 * Background removal used to live here (@imgly/background-removal + ~96 MB of
 * ISNet assets in public/models/imgly). The unified Photo Studio now segments
 * with the vendored MediaPipe selfie model instead, see src/lib/selfie.js.
 */

/** Load a Blob/File into an HTMLImageElement (object URL revoked after decode). */
export function loadImageBlob(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Image load failed'))
    }
    img.src = url
  })
}

/** Apply a "document scan" style filter (grayscale + contrast) to a canvas. */
export function applyScanFilter(ctx, w, h, mode = 'none') {
  if (mode === 'none') return
  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i]
    let g = d[i + 1]
    let b = d[i + 2]
    let gray = 0.299 * r + 0.587 * g + 0.114 * b
    if (mode === 'bw') gray = gray > 150 ? 255 : gray < 110 ? 0 : gray
    else if (mode === 'enhance') gray = Math.max(0, Math.min(255, (gray - 128) * 1.6 + 128))
    d[i] = d[i + 1] = d[i + 2] = gray
  }
  ctx.putImageData(img, 0, 0)
}

export { canvasToBlob }

export {
  readJpegExifOrientation,
  readJpegSize,
  exifTransform,
  orientationBakeMode,
  uprightCanvas,
  redrawCanvas,
  rotateCanvas,
} from './exif.js'
